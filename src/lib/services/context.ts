import type { Repository } from "@/lib/data/repository";
import type { Actor } from "@/lib/types";

export type Ctx = {
  repo: Repository;
  actor: Actor;
};
