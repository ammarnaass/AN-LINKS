import {
  ALL_BIO_SECTIONS,
  type AppearanceConfig,
  type PartialAppearanceConfig,
} from "../types/appearance-config.types";
import { DEFAULT_APPEARANCE_CONFIG } from "./appearance-config.defaults";
import {
  normalizeSectionOrder,
  validateAppearanceConfigPatch,
} from "./appearance-config.validators";

export { DEFAULT_APPEARANCE_CONFIG, normalizeSectionOrder, validateAppearanceConfigPatch };

export function resolveAppearanceConfig(raw: unknown): AppearanceConfig {
  const checked = validateAppearanceConfigPatch(raw);
  if (!checked.valid || !checked.value) {
    return { ...DEFAULT_APPEARANCE_CONFIG, sectionOrder: [...ALL_BIO_SECTIONS] };
  }
  return {
    ...DEFAULT_APPEARANCE_CONFIG,
    ...checked.value,
    sectionOrder: checked.value.sectionOrder
      ? normalizeSectionOrder(checked.value.sectionOrder)
      : [...ALL_BIO_SECTIONS],
  };
}

export function mergeAppearanceConfig(
  current: unknown,
  patch: PartialAppearanceConfig
): AppearanceConfig {
  const base = resolveAppearanceConfig(current);
  const checked = validateAppearanceConfigPatch(patch);
  if (!checked.valid || !checked.value) return base;
  return {
    ...base,
    ...checked.value,
    sectionOrder: checked.value.sectionOrder
      ? normalizeSectionOrder(checked.value.sectionOrder)
      : base.sectionOrder,
  };
}
