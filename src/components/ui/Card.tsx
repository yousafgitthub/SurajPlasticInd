import { cx } from "@/lib/cx";

type CardProps = {
  children: React.ReactNode;
  className?: string;
};

export function Card({ children, className }: CardProps) {
  return <section className={cx("card", className)}>{children}</section>;
}
