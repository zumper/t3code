import * as NodePath from "@effect/platform-node/NodePath";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as DesktopConfig from "./DesktopConfig.ts";
import * as DesktopEnvironment from "./DesktopEnvironment.ts";

const makeEnvironment = (env: Record<string, string | undefined> = {}) =>
  DesktopEnvironment.DesktopEnvironment.pipe(
    Effect.provide(
      DesktopEnvironment.layer({
        dirname: "/repo/apps/desktop/dist-electron",
        homeDirectory: "/Users/alice",
        platform: "darwin",
        processArch: "arm64",
        appVersion: "0.0.22",
        appPath: "/Applications/T3 Code.app/Contents/Resources/app.asar",
        isPackaged: false,
        resourcesPath: "/Applications/T3 Code.app/Contents/Resources",
        runningUnderArm64Translation: false,
      }).pipe(
        Layer.provide(
          Layer.mergeAll(NodeServices.layer, NodePath.layerPosix, DesktopConfig.layerTest(env)),
        ),
      ),
    ),
  );

describe("T3CODE_DESKTOP_APP_DATA_DIR", () => {
  it.effect("lets a launch check keep its macOS profile apart from the user's open app", () =>
    Effect.gen(function* () {
      const standard = yield* makeEnvironment();
      const separate = yield* makeEnvironment({
        T3CODE_DESKTOP_APP_DATA_DIR: "/tmp/launch-check/app-data",
      });

      assert.equal(standard.appDataDirectory, "/Users/alice/Library/Application Support");
      assert.equal(separate.appDataDirectory, "/tmp/launch-check/app-data");
    }),
  );
});
