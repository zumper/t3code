import { DEFAULT_UNIFIED_SETTINGS } from "@t3tools/contracts/settings";
import { useGT } from "gt-react";

import { DraftInput } from "../ui/draft-input";
import { SettingResetButton, SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

/** Settings → Chat → Pinned skills: the skills shown as buttons beside the composer. */
export function PinnedSkillsSettingsRow() {
  const setting = useSearchableSetting();
  const gt = useGT();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  return (
    <SettingsRow
      {...setting("pinned-skills")}
      description={gt`Skills to show as buttons beside the composer. Each button sends its skill right away.`}
      resetAction={
        settings.pinnedSkills.length > 0 ? (
          <SettingResetButton
            ariaLabel={gt`Reset pinned skills to default`}
            onClick={() => updateSettings({ pinnedSkills: DEFAULT_UNIFIED_SETTINGS.pinnedSkills })}
          />
        ) : null
      }
      control={
        <DraftInput
          nativeInput
          size="sm"
          className="w-full sm:w-64"
          aria-label={gt`Pinned skills`}
          placeholder={gt`Skill names, comma-separated`}
          autoCapitalize="none"
          spellCheck={false}
          value={settings.pinnedSkills.join(", ")}
          onCommit={(next) =>
            updateSettings({
              // People type skills as $name or /name.
              pinnedSkills: next
                .split(/[\s,]+/)
                .map((name) => name.replace(/^[$/]/, ""))
                .filter(Boolean),
            })
          }
        />
      }
    />
  );
}
