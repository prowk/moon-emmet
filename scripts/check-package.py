import json
import os
import re
import shutil
import subprocess
import tempfile
import tarfile
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
MOON = shutil.which("moon")


def run(*args, cwd=ROOT):
    subprocess.run([MOON, *args], cwd=cwd, check=True)


def main():
    subprocess.run([shutil.which("node"), "scripts/check-toolchain.mjs"], cwd=ROOT, check=True)
    # 从真正的归档创建隔离工作区，消费者只能使用公开接口。
    manifest = (ROOT / "moon.mod").read_text(encoding="utf-8")
    version = re.search(r'version\s*=\s*"([^"]+)"', manifest).group(1)
    run("package")
    archive = ROOT / "_build" / "publish" / f"prowk-moon-emmet-{version}.zip"
    workspace = Path(tempfile.mkdtemp(prefix="consumer-", dir=archive.parent))
    library = workspace / "library"
    consumer = workspace / "consumer"
    with ZipFile(archive) as package:
        names = package.namelist()
        for name in names:
            path = Path(name)
            assert not path.is_absolute() and ".." not in path.parts, name
            assert not any(part in {"research", "node_modules", "_build"} for part in path.parts), name
            assert not any(ord(char) > 127 for char in name), name
        for required in ["moon.mod", "moon.pkg", "LICENSE", "THIRD_PARTY_NOTICES.md", "licenses/moonbit-core-LICENSE.txt", "licenses/moonbit-core-NOTICE.txt", "README.md", "snippets.mbt", "docs/api.md"]:
            assert required in names, required
        package.extractall(library)
    consumer.mkdir()
    (workspace / "moon.work").write_text('members = ["library", "consumer"]\n', encoding="utf-8")
    (consumer / "moon.mod").write_text(
        f'name = "local/consumer"\nimport {{ "prowk/moon-emmet@{version}" }}\n', encoding="utf-8")
    (consumer / "moon.pkg").write_text('import { "prowk/moon-emmet" @engine } for "test"\n', encoding="utf-8")
    (consumer / "consumer_test.mbt").write_text('''///|
test "从发布包使用公开接口" {
  let options = @engine.Options::new(snippets=[@engine.Snippet::new("box", "section")])
  assert_eq(@engine.expand_with_options("box>p{hello}", options), Ok("<section><p>hello</p></section>"))
  assert_eq(@engine.expand("div[data-1=first data-$=middle DATA-1=last]"), Ok("<div data-1=\\"last\\"></div>"))
  assert_eq(@engine.expand_css("m10-20+c#fff"), Ok("margin: 10px 20px;\\ncolor: #fff;"))
  let result = @engine.expand_for_editor("a")
  guard result is Ok(value) else { fail("展开失败") }
  assert_eq(value.tabstops, [9, 11])
  let tree = @engine.parse("p*2")
  guard tree is Ok(nodes) else { fail("解析失败") }
  assert_eq(nodes[0].repeat_count, 2)
  assert_eq(@engine.wrap("p", "$5 < 10"), Ok("<p>$5 &lt; 10</p>"))
  assert_eq(@engine.expand_with_options(".item", @engine.Options::new(context="ul")), Ok("<li class=\\"item\\"></li>"))
}
''', encoding="utf-8")
    run("test", "consumer", "--target", "wasm-gc", "--deny-warn", cwd=workspace)
    run("test", "consumer", "--target", "js", "--deny-warn", cwd=workspace)
    run("build", "library/bridge", "--target", "js", "--release", cwd=workspace)
    # 同时核验本地 npm 归档；消费者直接导入编译核心，无需安装工具链或依赖。
    subprocess.run([shutil.which("node"), "scripts/build-sdk.mjs"], cwd=ROOT, check=True)
    npm = shutil.which("npm")
    packed = subprocess.check_output([npm, "pack", "--json", "--ignore-scripts", "--cache",
        str(ROOT / "_build" / "npm-cache"), "--pack-destination", str(archive.parent)],
        cwd=ROOT, shell=os.name == "nt", encoding="utf-8")
    npm_archive = archive.parent / json.loads(packed)[0]["filename"]
    sdk_dir = workspace / "sdk"
    with tarfile.open(npm_archive, "r:gz") as sdk:
        npm_names = sdk.getnames()
        allowed = {"package/package.json"} | {"package/" + name for name in json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["files"]}
        for member in sdk.getmembers():
            assert member.isfile() and member.name in allowed, member.name
        assert "package/dist/engine.js" in npm_names
        assert "package/index.d.ts" in npm_names
        assert "package/THIRD_PARTY_NOTICES.md" in npm_names
        assert "package/licenses/moonbit-core-LICENSE.txt" in npm_names
        assert "package/licenses/moonbit-core-NOTICE.txt" in npm_names
        sdk.extractall(sdk_dir, filter="data")
    package_root = sdk_dir / "package"
    assert not (package_root / "node_modules").exists()
    source = 'import assert from "node:assert/strict"; import {wrapText,expandForEditor} from ' + json.dumps((package_root / "index.mjs").as_uri()) + '; assert.equal(wrapText("p","$5 < 10").html,"<p>$5 &lt; 10</p>"); assert.equal(expandForEditor(".item",{context:"ul"}).html,\'<li class="item"></li>\');'
    subprocess.run([shutil.which("node"), "--input-type=module", "-e", source], cwd=package_root, check=True)
    command = subprocess.run([shutil.which("node"), str(package_root / "bin" / "moon-emmet.mjs"),
        "--stdin", "--context", "ul"], input=".item\n", capture_output=True, text=True, encoding="utf-8", check=True)
    assert command.stdout.strip() == '<li class="item"></li>'
    consumer_types = package_root / "consumer.mts"
    consumer_types.write_text((ROOT / "scripts" / "sdk-consumer.mts").read_text(encoding="utf-8"), encoding="utf-8")
    subprocess.run([shutil.which("node"), str(ROOT / "node_modules" / "typescript" / "bin" / "tsc"),
        "--noEmit", "--strict", "--module", "nodenext", "--target", "es2022", "--lib", "es2022", str(consumer_types)], check=True)
    report = {"version": version, "archive": str(archive), "files": len(names),
              "consumer_targets": ["wasm-gc", "js"], "bridge_build": "passed",
              "npm_archive": str(npm_archive), "sdk_consumer": "passed"}
    (archive.parent / "verification.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
