import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function getBuildPaths(siteUrl?: string, mode = "production"): string[] {
  const env = { ...process.env, NODE_ENV: mode } as NodeJS.ProcessEnv;
  delete env.NEXT_PUBLIC_BASE_URL;
  if (siteUrl !== undefined) env.NEXT_PUBLIC_BASE_URL = siteUrl;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", `
    import config from './web/next.config.mjs';
    console.log(JSON.stringify([config.basePath, config.env.NEXT_PUBLIC_BASE_PATH]));
  `], { env, encoding: "utf8" });
  return JSON.parse(output);
}

describe("웹 빌드의 기준 경로", () => {
  it("새 도메인의 루트에서 라우트와 정적 파일을 제공한다", () => {
    expect(getBuildPaths("https://digest.z1hoon.com/")).toEqual(["", ""]);
  });

  it("기존 GitHub Pages 주소의 저장소 경로를 유지한다", () => {
    expect(getBuildPaths("https://jiehoonpark.github.io/development-digest/")).toEqual([
      "/development-digest", "/development-digest",
    ]);
  });

  it("URL 미지정 상태에서도 기존 운영 기본값을 유지한다", () => {
    expect(getBuildPaths()).toEqual(["/development-digest", "/development-digest"]);
  });

  it("로컬 개발 서버는 배포 URL과 관계없이 루트에서 실행한다", () => {
    expect(getBuildPaths("https://jiehoonpark.github.io/development-digest/", "development")).toEqual(["", ""]);
  });
});
