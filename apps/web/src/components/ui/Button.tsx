import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "outline";

interface ButtonLookProps {
  variant?: ButtonVariant;
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLookProps {}

export interface ButtonLinkProps extends ButtonLookProps {
  href: string;
  "aria-label"?: string;
}

function buttonClasses(variant: ButtonVariant, className?: string) {
  return [styles.button, styles[variant], className].filter(Boolean).join(" ");
}

function ButtonContent({ icon, children }: Pick<ButtonLookProps, "icon" | "children">) {
  return (
    <>
      {icon ? <span className={styles.icon}>{icon}</span> : null}
      <span className={styles.label}>{children}</span>
    </>
  );
}

/** Brand button with a solid pixel shadow and visible hover/focus/active states. */
export function Button({
  variant = "primary",
  icon,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, className)} {...rest}>
      <ButtonContent icon={icon}>{children}</ButtonContent>
    </button>
  );
}

/** Navigation that looks like a button. Use it instead of a button that only changes page. */
export function ButtonLink({
  variant = "primary",
  icon,
  className,
  children,
  href,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link href={href} prefetch={false} className={buttonClasses(variant, className)} {...rest}>
      <ButtonContent icon={icon}>{children}</ButtonContent>
    </Link>
  );
}
