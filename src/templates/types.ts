import type { ComponentType, LazyExoticComponent } from 'react';
import type { MohitCategory } from '../mohit/data/catalog';
import type { TemplateKey } from '../types/card';

export type TemplateRuntimeMode = 'preview' | 'published';

export type TemplateFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'card-select'
  | 'text-array'
  | 'image-gallery'
  | 'custom';

export interface TemplateFieldDef {
  key: string;
  label: string;
  type: TemplateFieldType;
  required: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  maxItems?: number;
  minItems?: number;
  acceptedMimeTypes?: string[];
  maxFileSizeBytes?: number;
  placeholder?: string;
}

export interface TemplateStepDef {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  fields: TemplateFieldDef[];
}

export interface TemplateSceneDef {
  id: string;
  order: number;
  title: string;
  optional?: boolean;
  skipCondition?: string;
}

export interface TemplateAssetSpec {
  key: string;
  label: string;
  kind: 'image' | 'svg' | 'video' | 'audio' | 'canvas';
  path: string;
  replaceable: boolean;
  fallbackDescription: string;
}

export interface TemplateManifest {
  id: string;
  slug: string;
  templateKey: TemplateKey;
  name: string;
  description: string;
  category: Exclude<MohitCategory, 'all'>;
  version: string;
  steps: TemplateStepDef[];
  scenes: TemplateSceneDef[];
  mediaRequirements: {
    maxCustomerPhotos: number;
    maxFileSizeBytes: number;
    acceptedMimeTypes: string[];
    captionMaxLength: number;
  };
  systemAssets: TemplateAssetSpec[];
}

export interface TemplateBuilderProps {
  manifest: TemplateManifest;
  productSlug: string;
  priceInr: number;
  onPublishRequested?: (payload: Record<string, unknown>) => void;
}

export interface TemplateExperienceProps<TData = Record<string, unknown>> {
  manifest: TemplateManifest;
  data: TData;
  mode: TemplateRuntimeMode;
  cardId?: string;
  onUnlockCheckout?: () => void;
  onShare?: () => void;
  onReplay?: () => void;
}

export interface TemplateRegistryEntry {
  manifest: TemplateManifest;
  BuilderComponent: LazyExoticComponent<ComponentType<TemplateBuilderProps>>;
  ExperienceComponent: LazyExoticComponent<ComponentType<TemplateExperienceProps>>;
}
