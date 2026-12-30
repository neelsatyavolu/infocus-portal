import { PageEnter } from "@/components/shell/page-enter";

export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <PageEnter>{children}</PageEnter>;
}
