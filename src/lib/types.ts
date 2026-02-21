export const DiabetesType = {
  TYPE1: 'TYPE1',
  TYPE2: 'TYPE2',
  GESTATIONAL: 'GESTATIONAL',
  PREDIABETES: 'PREDIABETES',
  LADA: 'LADA',
  MODY: 'MODY',
  OTHER: 'OTHER'
} as const;

export type DiabetesType = typeof DiabetesType[keyof typeof DiabetesType];

export const CGMProvider = {
  DEXCOM: 'DEXCOM',
  FREESTYLE_LIBRE: 'FREESTYLE_LIBRE'
} as const;

export type CGMProvider = typeof CGMProvider[keyof typeof CGMProvider];

export const SpikeSeverity = {
  LOW: 'LOW',
  MODERATE: 'MODERATE',
  HIGH: 'HIGH',
  SEVERE: 'SEVERE'
} as const;

export type SpikeSeverity = typeof SpikeSeverity[keyof typeof SpikeSeverity];

export const WorkoutType = {
  CARDIO: 'CARDIO',
  STRENGTH: 'STRENGTH',
  HIIT: 'HIIT',
  YOGA: 'YOGA',
  WALKING: 'WALKING',
  RUNNING: 'RUNNING',
  CYCLING: 'CYCLING',
  SWIMMING: 'SWIMMING',
  OTHER: 'OTHER'
} as const;

export type WorkoutType = typeof WorkoutType