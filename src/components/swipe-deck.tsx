"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { cookCardAction, loadDeckAction, saveCardAction } from "@/app/actions";
import { Confetti } from "@/components/confetti";
import { MealPhoto } from "@/components/meal-photo";
import { tap, toast } from "@/components/toast";
import { motion as springs } from "@/design/tokens";
import type { DeckCard, Steer } from "@/lib/types";

type Meal = { recipeId: string; title: string; isBatchCook: boolean; mealType?: "dinner" | "lunch" };

function dinnerCount(meals: Meal[]) {
  return meals.filter((meal) => meal.mealType !== "lunch").length;
}

function planTitle(meals: Meal[]) {
  const dinners = dinnerCount(meals);
  const lunches = meals.length - dinners;
  if (dinners === 0 && lunches === 0) return "Feed the week";
  if (dinners >= 3 && lunches > 0) return "Dinners are set, and lunch is packed.";
  if (dinners >= 3) return "That’s a proper week.";
  if (dinners === 0) return lunches === 1 ? "Lunch is in. Dinners still open." : "Lunches packed. Dinners still open.";
  return `${dinners} dinner${dinners === 1 ? "" : "s"} down. Room for a lunch too.`;
}

export function SwipeDeck({ initialCards, initialMeals }: { initialCards: DeckCard[]; initialMeals: Meal[] }) {
  const [cards, setCards] = useState(initialCards);
  const [meals, setMeals] = useState(initialMeals);
  const [steer, setSteer] = useState<Steer>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [pending, start] = useTransition();
  const mealsBefore = useRef(dinnerCount(initialMeals));

  useEffect(() => {
    const dinners = dinnerCount(meals);
    if (mealsBefore.current < 3 && dinners >= 3) setBurst((value) => value + 1);
    mealsBefore.current = dinners;
  }, [meals]);

  function toggle(key: keyof Steer) {
    const previous = steer;
    const next = { ...steer, [key]: !steer[key] };
    setSteer(next);
    tap();
    start(async () => {
      try {
        const deck = await loadDeckAction(next, skipped);
        setCards(deck.cards);
      } catch {
        setSteer(previous);
        toast("The ideas stayed put. Try that again.");
      }
    });
  }

  async function commit(card: DeckCard, action: "skip" | "save" | "cook") {
    setError(null);
    tap();
    if (action === "skip") {
      setSkipped((current) => [...current, card.title]);
      setCards((current) => current.slice(1));
      return;
    }
    const pendingId = card.recipeId ?? `pending-${card.key}`;
    setCards((current) => current.slice(1));
    if (action === "cook") {
      setMeals((current) =>
        current.some((meal) => meal.recipeId === pendingId)
          ? current
          : [...current, { recipeId: pendingId, title: card.title, isBatchCook: card.isBatchCook, mealType: card.mealType }],
      );
    }
    try {
      if (action === "save") {
        await saveCardAction(card);
        setSkipped((current) => [...current, card.title]);
      } else {
        const list = await cookCardAction(card);
        if (list) {
          setMeals(
            list.meals.map((meal) => ({
              recipeId: meal.recipeId,
              title: meal.title,
              isBatchCook: meal.isBatchCook,
              mealType: meal.mealType,
            })),
          );
        }
      }
    } catch {
      setCards((current) => [card, ...current.filter((row) => row.key !== card.key)]);
      if (action === "cook") setMeals((current) => current.filter((meal) => meal.recipeId !== pendingId));
      setError("That one slipped. Give it another go.");
      toast("That one slipped. Give it another go.");
    }
  }

  const top = cards[0];

  return (
    <div className="stack">
      <Confetti signal={burst} />
      <div className="split">
        <div>
          <p className="eyebrow">This week</p>
          <h2>{planTitle(meals)}</h2>
        </div>
      </div>
      {meals.length > 0 ? (
        <div className="pills">
          {meals.map((meal) => (
            <span className="pill" key={meal.recipeId}>
              {meal.title}
              {meal.mealType === "lunch" ? " · lunch" : ""}
              {meal.isBatchCook ? " · batch" : ""}
            </span>
          ))}
        </div>
      ) : null}
      <div className="chips" role="toolbar" aria-label="Steer the ideas">
        <SteerChip label="Fancy chicken?" on={Boolean(steer.chicken)} onClick={() => toggle("chicken")} />
        <SteerChip label="Fish night?" on={Boolean(steer.fish)} onClick={() => toggle("fish")} />
        <SteerChip label="Cook once, eat twice" on={Boolean(steer.batch)} onClick={() => toggle("batch")} />
        <SteerChip label="Pack a lunch?" on={Boolean(steer.lunch)} onClick={() => toggle("lunch")} />
        <SteerChip label="Surprise us" on={Boolean(steer.fresh)} onClick={() => toggle("fresh")} />
      </div>
      <div className="deck-wrap">
        {cards[2] ? <BackCard index={2} card={cards[2]} /> : null}
        {cards[1] ? <BackCard index={1} card={cards[1]} /> : null}
        {top ? (
          <Card key={top.key} card={top} disabled={false} onAction={(action) => void commit(top, action)} />
        ) : (
          <div className="card stack" style={{ position: "absolute", inset: 0 }}>
            <h2>That’s the pass.</h2>
            <p className="muted">Either the week is sorted, or you’re being picky. Both are allowed.</p>
            <button
              className="button primary"
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const deck = await loadDeckAction(steer, skipped);
                  setCards(deck.cards);
                })
              }
            >
              Shuffle again
            </button>
          </div>
        )}
      </div>
      {error ? <p className="small">{error}</p> : null}
      <p className="kbd">Right means yes. Left means not this week. Up files it in the recipe book.</p>
    </div>
  );
}

function SteerChip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button className={`chip ${on ? "on" : ""}`} type="button" aria-pressed={on} onClick={onClick}>
      {label}
    </button>
  );
}

function BackCard({ card, index }: { card: DeckCard; index: number }) {
  return (
    <div className="deck-card" style={{ transform: `translateY(${index * 10}px) scale(${1 - index * 0.04})`, zIndex: 2 - index }} aria-hidden>
      <Art card={card} />
    </div>
  );
}

function Card({ card, onAction, disabled }: { card: DeckCard; onAction: (action: "skip" | "save" | "cook") => void; disabled: boolean }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-16, 16]);
  const yesOpacity = useTransform(x, [24, 120], [0, 1]);
  const noOpacity = useTransform(x, [-120, -24], [1, 0]);
  const saveOpacity = useTransform(y, [-120, -24], [1, 0]);

  async function finish(action: "skip" | "save" | "cook") {
    if (disabled) return;
    await Promise.all([
      animate(x, action === "cook" ? 560 : action === "skip" ? -560 : 0, {
        ...springs.fling,
        velocity: action === "cook" ? 900 : action === "skip" ? -900 : 0,
      }),
      animate(y, action === "save" ? -680 : 0, {
        ...springs.fling,
        velocity: action === "save" ? -1100 : 0,
      }),
    ]);
    onAction(action);
  }

  return (
    <motion.article
      className="deck-card"
      style={{ x, y, rotate, zIndex: 3 }}
      drag={!disabled}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={springs.drag.elastic}
      dragTransition={{ bounceStiffness: springs.drag.bounceStiffness, bounceDamping: springs.drag.bounceDamping }}
      onDragEnd={(_, info) => {
        if (info.offset.x > 100 || info.velocity.x > 700) void finish("cook");
        else if (info.offset.x < -100 || info.velocity.x < -700) void finish("skip");
        else if (info.offset.y < -90 || info.velocity.y < -700) void finish("save");
        else {
          void animate(x, 0, springs.settle);
          void animate(y, 0, springs.settle);
        }
      }}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") void finish("cook");
        if (event.key === "ArrowLeft") void finish("skip");
        if (event.key === "ArrowUp") void finish("save");
      }}
      aria-label={card.title}
    >
      <Art card={card} />
      <motion.div className="stamp" style={{ opacity: yesOpacity, right: 18, color: "#335521" }}>
        Yes
      </motion.div>
      <motion.div className="stamp" style={{ opacity: noOpacity, left: 18, color: "#F46B50" }}>
        Not now
      </motion.div>
      <motion.div className="stamp" style={{ opacity: saveOpacity, left: 18, top: 78, color: "#232220" }}>
        Keep it
      </motion.div>
      <div className="deck-body">
        <h2>{card.title}</h2>
        <p>{card.blurb}</p>
        {card.hiddenVeg ? <p className="note sage">{card.hiddenVeg}</p> : null}
        <div className="tags">
          {card.tags.slice(0, 3).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
        <div className="actions-3">
          <button className="button quiet" type="button" disabled={disabled} onClick={() => void finish("skip")}>
            Not now
          </button>
          <button className="button quiet" type="button" disabled={disabled || card.origin === "saved"} onClick={() => void finish("save")}>
            {card.origin === "saved" ? "Already ours" : "Save it"}
          </button>
          <button className="button primary" type="button" disabled={disabled} onClick={() => void finish("cook")}>
            This week
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function Art({ card }: { card: DeckCard }) {
  const label = card.origin === "saved" ? "From your kitchen" : card.freshness === "new" ? "New idea" : "You already like this";
  return (
    <div className="deck-art">
      <MealPhoto title={card.title} imageUrl={card.imageUrl} priority />
      <div className="deck-art-tags">
        <span className="tag">{label}</span>
        {card.mealType === "lunch" ? <span className="tag">Lunch</span> : null}
        {card.isBatchCook ? <span className="tag">Batch</span> : null}
      </div>
    </div>
  );
}
