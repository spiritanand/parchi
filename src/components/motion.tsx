"use client";

import {
  type HTMLMotionProps,
  MotionConfig,
  motion,
  stagger,
  type Transition,
  useInView,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export const spring = {
  soft: { type: "spring", visualDuration: 0.5, bounce: 0 },
  snappy: { type: "spring", visualDuration: 0.22, bounce: 0 },
  settle: { type: "spring", visualDuration: 0.55, bounce: 0.18 },
} as const satisfies Record<string, Transition>;

const instant: Transition = { duration: 0 };

type Tag = "div" | "ul" | "ol" | "li" | "dl" | "h2" | "p";
const tagOf = (as: Tag) => motion[as] as typeof motion.div;
type BaseProps = Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "whileInView" | "variants" | "transition" | "ref"
> & { as?: Tag };

const noop = () => () => {};
// False while hydrating server HTML, so nothing server-rendered starts hidden; true for later client mounts.
export const useAnimateIn = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.soft}>
      {children}
    </MotionConfig>
  );
}

type Phase = "still" | "hidden" | "show";

// Hides only what is still below the fold once scripts run, so the server render and a failed script both leave it visible.
function useReveal(amount: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const reduce = useReducedMotion();
  const seen = useInView(ref, { once: true, amount });

  useEffect(() => {
    const node = ref.current;
    if (!node || reduce) return;
    if (node.getBoundingClientRect().top > window.innerHeight) setArmed(true);
  }, [reduce]);

  const phase: Phase = !armed ? "still" : seen ? "show" : "hidden";
  return { ref, phase };
}

export function Reveal({
  as = "div",
  delay = 0,
  y = 10,
  amount = 0.3,
  ...rest
}: BaseProps & { delay?: number; y?: number; amount?: number }) {
  const M = tagOf(as);
  const { ref, phase } = useReveal(amount);
  return (
    <M
      ref={ref}
      initial={false}
      animate={
        phase === "hidden"
          ? { opacity: 0, y, transition: instant }
          : { opacity: 1, y: 0, transition: { ...spring.soft, delay } }
      }
      {...rest}
    />
  );
}

const item: Variants = {
  still: { opacity: 1, y: 0 },
  hidden: { opacity: 0, y: 10, transition: instant },
  show: { opacity: 1, y: 0, transition: spring.soft },
};

export function Stagger({
  as = "div",
  delay = 0,
  gap = 0.06,
  amount = 0.15,
  ...rest
}: BaseProps & { delay?: number; gap?: number; amount?: number }) {
  const M = tagOf(as);
  const { ref, phase } = useReveal(amount);
  const variants: Variants = {
    still: {},
    hidden: {},
    show: {
      transition: { delayChildren: stagger(gap, { startDelay: delay }) },
    },
  };
  return (
    <M
      ref={ref}
      initial={false}
      animate={phase}
      variants={variants}
      {...rest}
    />
  );
}

export function StaggerItem({ as = "div", ...rest }: BaseProps) {
  const M = tagOf(as);
  return <M variants={item} {...rest} />;
}

export function Press({
  children,
  className = "inline-flex",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.span
      className={className}
      whileTap={{ scale: 0.97 }}
      transition={spring.snappy}
    >
      {children}
    </motion.span>
  );
}
