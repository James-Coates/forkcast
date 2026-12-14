import { register } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

register("./alias-hooks.mjs", pathToFileURL(`${path.join(process.cwd(), "scripts")}${path.sep}`));
