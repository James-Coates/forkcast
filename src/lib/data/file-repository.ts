import "server-only";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { emptyState, MemoryRepository, type DatabaseState } from "@/lib/data/memory-repository";

async function loadState(filePath: string): Promise<DatabaseState> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as DatabaseState;
    return { ...emptyState(), ...parsed };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyState();
    throw error;
  }
}

export class FileRepository extends MemoryRepository {
  private ready: Promise<void>;

  constructor(private filePath: string) {
    super(emptyState());
    this.ready = loadState(filePath).then((state) => {
      this.state = state;
    });
  }

  protected override async persist(): Promise<void> {
    await this.ready;
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    await writeFile(temporary, JSON.stringify(this.state, null, 2));
    await rename(temporary, this.filePath);
  }

  private async gate<T>(work: () => Promise<T>): Promise<T> {
    await this.ready;
    return work();
  }

  override getProfile(userId: string) {
    return this.gate(() => super.getProfile(userId));
  }
  override getHousehold(householdId: string) {
    return this.gate(() => super.getHousehold(householdId));
  }
  override listMembers(householdId: string) {
    return this.gate(() => super.listMembers(householdId));
  }
  override createHousehold(input: Parameters<MemoryRepository["createHousehold"]>[0]) {
    return this.gate(() => super.createHousehold(input));
  }
  override joinHousehold(input: Parameters<MemoryRepository["joinHousehold"]>[0]) {
    return this.gate(() => super.joinHousehold(input));
  }
  override renameHousehold(householdId: string, name: string) {
    return this.gate(() => super.renameHousehold(householdId, name));
  }
  override createToken(token: Parameters<MemoryRepository["createToken"]>[0]) {
    return this.gate(() => super.createToken(token));
  }
  override listTokens(householdId: string) {
    return this.gate(() => super.listTokens(householdId));
  }
  override revokeToken(householdId: string, tokenId: string) {
    return this.gate(() => super.revokeToken(householdId, tokenId));
  }
  override authenticateToken(tokenHash: string) {
    return this.gate(() => super.authenticateToken(tokenHash));
  }
  override touchToken(tokenId: string) {
    return this.gate(() => super.touchToken(tokenId));
  }
  override listRecipes(householdId: string) {
    return this.gate(() => super.listRecipes(householdId));
  }
  override getRecipe(householdId: string, recipeId: string) {
    return this.gate(() => super.getRecipe(householdId, recipeId));
  }
  override createRecipe(recipe: Parameters<MemoryRepository["createRecipe"]>[0]) {
    return this.gate(() => super.createRecipe(recipe));
  }
  override updateRecipe(householdId: string, recipeId: string, patch: Parameters<MemoryRepository["updateRecipe"]>[2]) {
    return this.gate(() => super.updateRecipe(householdId, recipeId, patch));
  }
  override deleteRecipe(householdId: string, recipeId: string) {
    return this.gate(() => super.deleteRecipe(householdId, recipeId));
  }
  override listFeedback(householdId: string) {
    return this.gate(() => super.listFeedback(householdId));
  }
  override addFeedback(feedback: Parameters<MemoryRepository["addFeedback"]>[0]) {
    return this.gate(() => super.addFeedback(feedback));
  }
  override listStaples(householdId: string) {
    return this.gate(() => super.listStaples(householdId));
  }
  override replaceStaples(householdId: string, staples: Parameters<MemoryRepository["replaceStaples"]>[1]) {
    return this.gate(() => super.replaceStaples(householdId, staples));
  }
  override getActiveWeek(householdId: string) {
    return this.gate(() => super.getActiveWeek(householdId));
  }
  override getWeek(householdId: string, weekId: string) {
    return this.gate(() => super.getWeek(householdId, weekId));
  }
  override createWeek(week: Parameters<MemoryRepository["createWeek"]>[0]) {
    return this.gate(() => super.createWeek(week));
  }
  override updateWeek(householdId: string, weekId: string, patch: Parameters<MemoryRepository["updateWeek"]>[2]) {
    return this.gate(() => super.updateWeek(householdId, weekId, patch));
  }
  override listMeals(weekId: string) {
    return this.gate(() => super.listMeals(weekId));
  }
  override addMeal(meal: Parameters<MemoryRepository["addMeal"]>[0]) {
    return this.gate(() => super.addMeal(meal));
  }
  override removeMeal(weekId: string, recipeId: string) {
    return this.gate(() => super.removeMeal(weekId, recipeId));
  }
  override listItems(weekId: string) {
    return this.gate(() => super.listItems(weekId));
  }
  override getItem(householdId: string, itemId: string) {
    return this.gate(() => super.getItem(householdId, itemId));
  }
  override syncUncheckedItems(householdId: string, weekId: string, desired: Parameters<MemoryRepository["syncUncheckedItems"]>[2]) {
    return this.gate(() => super.syncUncheckedItems(householdId, weekId, desired));
  }
  override setItemChecked(householdId: string, itemId: string, patch: Parameters<MemoryRepository["setItemChecked"]>[2]) {
    return this.gate(() => super.setItemChecked(householdId, itemId, patch));
  }
  override deleteItem(householdId: string, itemId: string) {
    return this.gate(() => super.deleteItem(householdId, itemId));
  }
  override listInputs(weekId: string) {
    return this.gate(() => super.listInputs(weekId));
  }
  override insertInput(input: Parameters<MemoryRepository["insertInput"]>[0]) {
    return this.gate(() => super.insertInput(input));
  }
  override deleteInputs(householdId: string, ids: string[]) {
    return this.gate(() => super.deleteInputs(householdId, ids));
  }
}

const globalStore = globalThis as unknown as { __forkcastFile?: FileRepository };

export function getFileRepository(filePath = path.join(process.cwd(), ".data", "store.json")): FileRepository {
  if (!globalStore.__forkcastFile) globalStore.__forkcastFile = new FileRepository(filePath);
  return globalStore.__forkcastFile;
}
