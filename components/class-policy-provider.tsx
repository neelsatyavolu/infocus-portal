"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_CLASS_POLICY, type ClassPolicy } from "@/src/lib/class-policy";

const ClassPolicyContext = createContext<ClassPolicy>(DEFAULT_CLASS_POLICY);

/** Mounted by the app layout with getClassPolicy(); pages outside it get the 2026–27 defaults. */
export function ClassPolicyProvider({ value, children }: { value: ClassPolicy; children: ReactNode }) {
  return <ClassPolicyContext.Provider value={value}>{children}</ClassPolicyContext.Provider>;
}

/** The class setup execs configured in Admin (grading rules, meetings, events, school years). */
export function useClassPolicy() {
  return useContext(ClassPolicyContext);
}
