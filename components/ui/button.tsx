import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/src/lib/utils";

/** Translucent, so it reads on the page, a card or a well. */
const SECONDARY = "bg-fill text-foreground hover:bg-fill-hover";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        // Solid Danger fill: only for the final "are you sure?" confirm (DESIGN.md §10).
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        // Quiet destructive: Danger text, no fill. Use for Delete/Remove everywhere else.
        "destructive-quiet": "text-danger hover:bg-danger-tint",
        // Outline and secondary are one button (DESIGN.md §14): a well fill, no border.
        outline: SECONDARY,
        secondary: SECONDARY,
        ghost: "text-foreground hover:bg-fill",
        link: "text-accent underline-offset-4 hover:underline"
      },
      size: {
        default: "h-control px-4",
        sm: "h-control-sm px-3 text-[13px]",
        lg: "h-11 px-6",
        icon: "h-control w-control",
        // Square 32px, for icon buttons beside size="sm" buttons.
        "icon-sm": "h-control-sm w-control-sm"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
