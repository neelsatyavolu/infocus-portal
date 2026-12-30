import { PageSlide } from "@/components/shell/page-slide";

export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <PageSlide>{children}</PageSlide>;
}
