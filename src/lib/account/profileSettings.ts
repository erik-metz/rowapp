/** The profile (plan 2) and the browser settings overlap: experience and machine (plan 10) and the heart-rate
 *  maximum, resting heart rate and birth year (plan 3). The profile is where the user enters them, so saving it copies them into the
 *  settings that the game reads. Pure, so it can be tested. */
import type { ProfilePatch } from './schemas';
import type { Settings } from '../training/settings';
import { experienceDefaults, isExperience } from '../technique/settings';
import { validBirthYear, validMaxHr, validRestHr } from '../training/heartRate';

/** Apply the profile fields to `s`; returns true when something changed. A changed experience also resets the
 *  technique defaults (like the experience question on the start page). Cleared profile fields clear the setting. */
export function applyProfileToSettings(p: ProfilePatch, s: Settings): boolean {
  let changed = false;
  if (isExperience(p.experience) && p.experience !== s.experience) {
    s.experience = p.experience;
    s.technique = experienceDefaults(p.experience);
    changed = true;
  }
  if (p.device?.type) {
    const device = { type: p.device.type, straps: !!p.device.adjustableStraps };
    if (device.type !== s.device.type || device.straps !== s.device.straps) { s.device = device; changed = true; }
  }
  if (p.maxHr !== undefined) {
    const v = validMaxHr(p.maxHr) ? p.maxHr : undefined;
    if (v !== s.hrMax) { if (v === undefined) delete s.hrMax; else s.hrMax = v; changed = true; }
  }
  if (p.restingHr !== undefined) {
    const v = validRestHr(p.restingHr) ? p.restingHr : undefined;
    if (v !== s.hrRest) { if (v === undefined) delete s.hrRest; else s.hrRest = v; changed = true; }
  }
  if (p.birthYear !== undefined) {
    const v = validBirthYear(p.birthYear) ? p.birthYear : undefined;
    if (v !== s.birthYear) { if (v === undefined) delete s.birthYear; else s.birthYear = v; changed = true; }
  }
  return changed;
}
