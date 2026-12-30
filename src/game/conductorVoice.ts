import type { TripDirection } from './types';

export type ConductorCalloutId =
  | 'out_before_nabinagar'
  | 'out_nabinagar'
  | 'out_savar'
  | 'out_hemayetpur'
  | 'out_gabtoli'
  | 'ret_before_gabtoli'
  | 'ret_gabtoli'
  | 'ret_hemayetpur'
  | 'ret_savar'
  | 'ret_nabinagar'
  | 'dropoff_ahead';

export interface ConductorCalloutDef {
  id: ConductorCalloutId;
  group: 'outbound' | 'return' | 'dropoff';
  label: string;
  text: string;
}

export const CONDUCTOR_CALLOUTS: ConductorCalloutDef[] = [
  {
    id: 'out_before_nabinagar',
    group: 'outbound',
    label: 'যাওয়ার পথ — নবীনগরের আগে',
    text: 'ওই মামা আহেন, নবীনগর, সাভার, হেমায়েতপুর, গাবতলী, গুলিস্তান',
  },
  {
    id: 'out_nabinagar',
    group: 'outbound',
    label: 'যাওয়ার পথ — নবীনগর থেকে',
    text: 'ওই মামা আহেন, সাভার, হেমায়েতপুর, গাবতলী, গুলিস্তান',
  },
  {
    id: 'out_savar',
    group: 'outbound',
    label: 'যাওয়ার পথ — সাভার থেকে',
    text: 'ওই মামা আহেন, হেমায়েতপুর, গাবতলী, গুলিস্তান',
  },
  {
    id: 'out_hemayetpur',
    group: 'outbound',
    label: 'যাওয়ার পথ — হেমায়েতপুর থেকে',
    text: 'ওই মামা আহেন, গাবতলী, গুলিস্তান',
  },
  {
    id: 'out_gabtoli',
    group: 'outbound',
    label: 'যাওয়ার পথ — গাবতলী থেকে',
    text: 'ওই মামা আহেন, গুলিস্তান',
  },
  {
    id: 'ret_before_gabtoli',
    group: 'return',
    label: 'ফিরতি পথ — গাবতলীর আগে',
    text: 'ওই মামা আহেন, গাবতলী, হেমায়েতপুর, সাভার, নবীনগর, ধামরাই',
  },
  {
    id: 'ret_gabtoli',
    group: 'return',
    label: 'ফিরতি পথ — গাবতলী থেকে',
    text: 'ওই মামা আহেন, হেমায়েতপুর, সাভার, নবীনগর, ধামরাই',
  },
  {
    id: 'ret_hemayetpur',
    group: 'return',
    label: 'ফিরতি পথ — হেমায়েতপুর থেকে',
    text: 'ওই মামা আহেন, সাভার, নবীনগর, ধামরাই',
  },
  {
    id: 'ret_savar',
    group: 'return',
    label: 'ফিরতি পথ — সাভার থেকে',
    text: 'ওই মামা আহেন, নবীনগর, ধামরাই',
  },
  {
    id: 'ret_nabinagar',
    group: 'return',
    label: 'ফিরতি পথ — নবীনগর থেকে',
    text: 'ওই মামা আহেন, ধামরাই',
  },
  {
    id: 'dropoff_ahead',
    group: 'dropoff',
    label: 'যাত্রী নামার ডাক',
    text: 'উস্তাদ, সামনে নামার আছে!',
  },
];

export const CONDUCTOR_CALLOUT_BY_ID: Record<ConductorCalloutId, ConductorCalloutDef> =
  CONDUCTOR_CALLOUTS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ConductorCalloutId, ConductorCalloutDef>,
  );

export function getConductorStopCallout(
  direction: TripDirection,
  stopKm: number,
): ConductorCalloutDef | null {
  if (direction === 'outbound') {
    if (stopKm >= 39.95) return null;
    if (stopKm >= 29.95) return CONDUCTOR_CALLOUT_BY_ID.out_gabtoli;
    if (stopKm >= 26.35) return CONDUCTOR_CALLOUT_BY_ID.out_hemayetpur;
    if (stopKm >= 21.25) return CONDUCTOR_CALLOUT_BY_ID.out_savar;
    if (stopKm >= 13.55) return CONDUCTOR_CALLOUT_BY_ID.out_nabinagar;
    return CONDUCTOR_CALLOUT_BY_ID.out_before_nabinagar;
  }

  // Return trip: গুলিস্তান -> গাবতলী -> হেমায়েতপুর -> সাভার -> নবীনগর -> ধামরাই
  if (stopKm <= 0.05) return null;
  if (stopKm > 30.05) return CONDUCTOR_CALLOUT_BY_ID.ret_before_gabtoli;
  if (stopKm > 26.45) return CONDUCTOR_CALLOUT_BY_ID.ret_gabtoli;
  if (stopKm > 21.35) return CONDUCTOR_CALLOUT_BY_ID.ret_hemayetpur;
  if (stopKm > 13.65) return CONDUCTOR_CALLOUT_BY_ID.ret_savar;
  return CONDUCTOR_CALLOUT_BY_ID.ret_nabinagar;
}

export function getDropoffCallout(): ConductorCalloutDef {
  return CONDUCTOR_CALLOUT_BY_ID.dropoff_ahead;
}
