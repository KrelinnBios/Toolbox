import { z } from "zod";
import { isValidCredential } from "../../src/shared/types";

export const credential = z.string().refine(isValidCredential);
