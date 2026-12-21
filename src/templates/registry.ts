import { lazy, type ComponentType } from 'react';
import { RESERVED_ROOT_SEGMENTS } from '../routes';
import type { TemplateExperienceProps, TemplateManifest, TemplateRegistryEntry } from './types';
import { STARLIGHT_MANIFEST } from './starlight/manifest';
import { BOARDEXAM_MANIFEST } from './boardexam/manifest';
import { OPENWHEN_MANIFEST } from './openwhen/manifest';
import { PHOTOPUZZLE_MANIFEST } from './photopuzzle/manifest';
import { MIDNIGHTBDAY_MANIFEST } from './midnightbday/manifest';
import { BDAYCOUNTDOWN_MANIFEST } from './bdaycountdown/manifest';
import { MISSIONMANANA_MANIFEST } from './missionmanana/manifest';
import { BESTIEWORLD_MANIFEST } from './bestieworld/manifest';
import { DILSEFM_MANIFEST } from './dilsefm/manifest';
import { LITTLEWORLD_MANIFEST } from './littleworld/manifest';
import { OURLITTLEWORLD_MANIFEST } from './ourlittleworld/manifest';
import { SUPPOSEDTOBEHERE_MANIFEST } from './supposedtobehere/manifest';
import { MAKEYOUROWN_MANIFEST } from './makeyourown/manifest';
import { OURSONG_MANIFEST } from './oursong/manifest';
import { NIGHTOFLIGHTS_MANIFEST } from './nightoflights/manifest';
import { DILSEBOOK_MANIFEST } from './dilsebook/manifest';
import { MUSEUM3D_MANIFEST } from './museum3d/manifest';
import { CHRISTMAS3D_MANIFEST } from './christmas3d/manifest';
import { NEWYEAR3D_MANIFEST } from './newyear3d/manifest';
import { DREAMYBDAY_MANIFEST } from './dreamybday/manifest';
import { ALBUM3D_MANIFEST } from './album3d/manifest';
import { MYHERO_MANIFEST } from './myhero/manifest';

const REGISTRY = new Map<string, TemplateRegistryEntry>();

export function validateTemplateManifest(manifest: TemplateManifest): string[] {
  const errors: string[] = [];
  if (!manifest.id || !/^[a-z0-9-]+$/.test(manifest.id)) {
    errors.push('Manifest id must be lowercase alphanumeric/hyphen.');
  }
  if (!manifest.slug || !/^[a-z0-9-]+$/.test(manifest.slug)) {
    errors.push('Manifest slug must be lowercase alphanumeric/hyphen.');
  }
  if ((RESERVED_ROOT_SEGMENTS as readonly string[]).includes(manifest.templateKey)) {
    errors.push(`Template key "${manifest.templateKey}" collides with a reserved route.`);
  }
  if (!manifest.version) {
    errors.push('Manifest version is required.');
  }
  if (!Array.isArray(manifest.steps) || manifest.steps.length === 0) {
    errors.push('Manifest must define at least one builder step.');
  }
  if (!Array.isArray(manifest.scenes) || manifest.scenes.length === 0) {
    errors.push('Manifest must define at least one recipient scene.');
  }
  return errors;
}

export function registerTemplate(entry: TemplateRegistryEntry): void {
  const errs = validateTemplateManifest(entry.manifest);
  if (errs.length > 0) {
    throw new Error(`Invalid template manifest (${entry.manifest.id}): ${errs.join(' ')}`);
  }
  REGISTRY.set(entry.manifest.slug, entry);
  REGISTRY.set(entry.manifest.templateKey, entry);
  REGISTRY.set(entry.manifest.id, entry);
}

export function getRegisteredTemplate(keyOrSlug?: string | null): TemplateRegistryEntry | null {
  if (!keyOrSlug) return null;
  return REGISTRY.get(keyOrSlug) ?? null;
}

export function listRegisteredTemplates(): TemplateRegistryEntry[] {
  const seen = new Set<string>();
  const out: TemplateRegistryEntry[] = [];
  for (const entry of REGISTRY.values()) {
    if (!seen.has(entry.manifest.id)) {
      seen.add(entry.manifest.id);
      out.push(entry);
    }
  }
  return out;
}

// Register code-driven templates (lazy-loaded chunks)
registerTemplate({
  manifest: STARLIGHT_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./starlight/StarlightBuilder').then((m) => ({ default: m.StarlightBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./starlight/StarlightExperience').then((m) => ({
      default: m.StarlightExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: BOARDEXAM_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./boardexam/BoardExamBuilder').then((m) => ({ default: m.BoardExamBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./boardexam/BoardExamExperience').then((m) => ({
      default: m.BoardExamExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: OPENWHEN_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./openwhen/OpenWhenBuilder').then((m) => ({ default: m.OpenWhenBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./openwhen/OpenWhenExperience').then((m) => ({
      default: m.OpenWhenExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: PHOTOPUZZLE_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./photopuzzle/PhotoPuzzleBuilder').then((m) => ({ default: m.PhotoPuzzleBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./photopuzzle/PhotoPuzzleExperience').then((m) => ({
      default: m.PhotoPuzzleExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: MIDNIGHTBDAY_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./midnightbday/MidnightBdayBuilder').then((m) => ({ default: m.MidnightBdayBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./midnightbday/MidnightBdayExperience').then((m) => ({
      default: m.MidnightBdayExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: BDAYCOUNTDOWN_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./bdaycountdown/BdayCountdownBuilder').then((m) => ({ default: m.BdayCountdownBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./bdaycountdown/BdayCountdownExperience').then((m) => ({
      default: m.BdayCountdownExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: MISSIONMANANA_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./missionmanana/MissionMananaBuilder').then((m) => ({ default: m.MissionMananaBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./missionmanana/MissionMananaExperience').then((m) => ({
      default: m.MissionMananaExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: BESTIEWORLD_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./bestieworld/BestieWorldBuilder').then((m) => ({ default: m.BestieWorldBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./bestieworld/BestieWorldExperience').then((m) => ({
      default: m.BestieWorldExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: DILSEFM_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./dilsefm/DilSeFmBuilder').then((m) => ({ default: m.DilSeFmBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./dilsefm/DilSeFmExperience').then((m) => ({
      default: m.DilSeFmExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: LITTLEWORLD_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./littleworld/LittleWorldBuilder').then((m) => ({ default: m.LittleWorldBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./littleworld/LittleWorldExperience').then((m) => ({
      default: m.LittleWorldExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: OURLITTLEWORLD_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./ourlittleworld/OurLittleWorldBuilder').then((m) => ({ default: m.OurLittleWorldBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./ourlittleworld/OurLittleWorldExperience').then((m) => ({
      default: m.OurLittleWorldExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: SUPPOSEDTOBEHERE_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./supposedtobehere/SupposedToBeHereBuilder').then((m) => ({ default: m.SupposedToBeHereBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./supposedtobehere/SupposedToBeHereExperience').then((m) => ({
      default: m.SupposedToBeHereExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: MAKEYOUROWN_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./makeyourown/MakeYourOwnBuilder').then((m) => ({ default: m.MakeYourOwnBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./makeyourown/MakeYourOwnExperience').then((m) => ({
      default: m.MakeYourOwnExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: OURSONG_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./oursong/OurSongBuilder').then((m) => ({ default: m.OurSongBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./oursong/OurSongExperience').then((m) => ({
      default: m.OurSongExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: NIGHTOFLIGHTS_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./nightoflights/NightOfLightsBuilder').then((m) => ({ default: m.NightOfLightsBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./nightoflights/NightOfLightsExperience').then((m) => ({
      default: m.NightOfLightsExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: DILSEBOOK_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./dilsebook/DilSeBookBuilder').then((m) => ({ default: m.DilSeBookBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./dilsebook/DilSeBookExperience').then((m) => ({
      default: m.DilSeBookExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: MUSEUM3D_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./museum3d/Museum3DBuilder').then((m) => ({ default: m.Museum3DBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./museum3d/Museum3DExperience').then((m) => ({
      default: m.Museum3DExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: CHRISTMAS3D_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./christmas3d/Christmas3DBuilder').then((m) => ({ default: m.Christmas3DBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./christmas3d/Christmas3DExperience').then((m) => ({
      default: m.Christmas3DExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: NEWYEAR3D_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./newyear3d/NewYear3DBuilder').then((m) => ({ default: m.NewYear3DBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./newyear3d/NewYear3DExperience').then((m) => ({
      default: m.NewYear3DExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: DREAMYBDAY_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./dreamybday/DreamyBdayBuilder').then((m) => ({ default: m.DreamyBdayBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./dreamybday/DreamyBdayExperience').then((m) => ({
      default: m.DreamyBdayExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: ALBUM3D_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./album3d/Album3DBuilder').then((m) => ({ default: m.Album3DBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./album3d/Album3DExperience').then((m) => ({
      default: m.Album3DExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});

registerTemplate({
  manifest: MYHERO_MANIFEST,
  BuilderComponent: lazy(() =>
    import('./myhero/MyHeroBuilder').then((m) => ({ default: m.MyHeroBuilder }))
  ),
  ExperienceComponent: lazy(() =>
    import('./myhero/MyHeroExperience').then((m) => ({
      default: m.MyHeroExperience as unknown as ComponentType<TemplateExperienceProps>,
    }))
  ),
});
