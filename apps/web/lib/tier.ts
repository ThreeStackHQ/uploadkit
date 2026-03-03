export type Tier = 'free' | 'indie' | 'pro';

const MB = 1024 * 1024;
const GB = 1024 * MB;

const STORAGE_LIMITS: Record<Tier, number> = {
  free: 500 * MB,
  indie: 5 * GB,
  pro: 50 * GB,
};

const BANDWIDTH_LIMITS: Record<Tier, number> = {
  free: 1 * GB,
  indie: 10 * GB,
  pro: 100 * GB,
};

const MAX_FILE_SIZE: Record<Tier, number> = {
  free: 10 * MB,
  indie: 50 * MB,
  pro: 100 * MB,
};

export function getStorageLimit(tier: Tier): number {
  return STORAGE_LIMITS[tier];
}

export function getBandwidthLimit(tier: Tier): number {
  return BANDWIDTH_LIMITS[tier];
}

export function getMaxFileSize(tier: Tier): number {
  return MAX_FILE_SIZE[tier];
}

export function getUploadLimit(tier: Tier): number {
  return MAX_FILE_SIZE[tier];
}

export function hasImageTransforms(tier: Tier): boolean {
  return tier !== 'free';
}
