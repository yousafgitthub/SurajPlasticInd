import Link from "next/link";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "secondary" | "outline" | "danger" | "icon" | "ghost";
export type ButtonSize = "sm" | "md";

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
  title?: string;
};

type ButtonAsButton = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps & {
  href: string;
  type?: never;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
};

export type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", className, children, disabled, title } = props;
  const classes = cx("btn", `btn-${variant}`, size === "sm" && "btn-sm", className);

  if ("href" in props && props.href) {
    if (disabled) {
      return (
        <span className={cx(classes, "pointer-events-none opacity-50")} aria-disabled="true" title={title}>
          {children}
        </span>
      );
    }
    return (
      <Link href={props.href} className={classes} title={title} onClick={props.onClick}>
        {children}
      </Link>
    );
  }

  const { type = "button", ...rest } = props as ButtonAsButton;
  return (
    <button type={type} className={classes} disabled={disabled} title={title} {...rest}>
      {children}
    </button>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <Button {...props} variant="primary" />;
}

export function SecondaryButton(props: ButtonProps) {
  return <Button {...props} variant="secondary" />;
}

export function OutlineButton(props: ButtonProps) {
  return <Button {...props} variant="outline" />;
}

export function DangerButton(props: ButtonProps) {
  return <Button {...props} variant="danger" />;
}
