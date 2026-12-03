/**
 * A hidden "Test Student" account, so execs can try the Portal (mainly the Applicant Portal) as a
 * regular student. Nobody can sign in as it: the .invalid address has no inbox and no Google
 * account. The super admin and adviser reach it with View as. It's left out of every people list
 * (prisma.ts) and applies exactly like any student (never to hidden drafts), except its
 * applications are tagged Mock so they never count. Edge-safe.
 */

export const TEST_STUDENT_ID = "test_student";
export const TEST_STUDENT_EMAIL = "test.student@infocus.invalid";
export const TEST_STUDENT_NAME = "Test Student";

export function isTestStudentEmail(email?: string | null) {
  return email?.trim().toLowerCase() === TEST_STUDENT_EMAIL;
}
