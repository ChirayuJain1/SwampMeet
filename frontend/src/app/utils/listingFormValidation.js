export const COURSE_CODE_PATTERN = /^[A-Za-z]+\d+$/;

export function isValidListingId(id) {
  if (id == null || id === '') return false;
  const normalized = String(id).trim().toLowerCase();
  return Boolean(normalized) && normalized !== 'null' && normalized !== 'undefined';
}

const COURSE_CODE_INVALID_MESSAGE =
  'Course code must use only letters and numbers, with numbers after letters (e.g., CSC648 or CSC 648).';

/** Inline validation for listing course code fields (same pattern as price). */
export function getCourseCodeValidationMessage(rawCourseCode) {
  const compact = String(rawCourseCode ?? '').replace(/\s+/g, '');
  if (!compact) return null;
  if (!COURSE_CODE_PATTERN.test(compact)) {
    return COURSE_CODE_INVALID_MESSAGE;
  }
  return null;
}

export function getListingRequiredFieldsMessage(isEdit = false) {
  return isEdit
    ? 'Please fill in all required fields before saving.'
    : 'Please fill in all required fields before posting.';
}

export function getCourseCodeContinueMessage(isEdit = false) {
  return isEdit
    ? "You haven't entered a course code. Continue anyway? Click Save Changes again to continue."
    : "You haven't entered a course code. Continue anyway? Click Post Item again to continue.";
}
