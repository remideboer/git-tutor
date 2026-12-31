// An incorrect and an alternative solution for every task of lessons/00-terminal.
import type { Cases } from "../helpers.ts";

export const terminalCases: Cases = {
  "uitleg-pwd": { incorrect: ["wrong answer"], alternative: ["ls", "wrong answer", "right answer"] },
  "uitleg-ls": { incorrect: ["wrong answer"], alternative: ["ls", "right answer"] },
  "uitleg-cd": { incorrect: ["wrong answer"], alternative: ["cd foto", "right answer"] },
  "uitleg-tab": { incorrect: ["wrong answer"], alternative: ["cd ./vakantiefotos/", "right answer"] },
  "uitleg-terug": { incorrect: ["cd foto", "wrong answer"], alternative: ["cd foto", "cd ../foto", "cd ..", "right answer"] },
  "uitleg-mkdir": { incorrect: ["cd foto", "mkdir video"], alternative: ["cd foto", "mkdir ../video"] },
  "oefenen-ls": { incorrect: ["wrong answer"], alternative: ["ls", "right answer"] },
  "oefenen-pwd": { incorrect: ["cd planten", "wrong answer"], alternative: ["cd planten", "cd ../dieren", "right answer"] },
  "oefenen-cd": { incorrect: ["wrong answer"], alternative: ["ls school", "cd vrienden", "cd ../school", "right answer"] },
  "oefenen-terug": { incorrect: ["cd rechts", "ls", "right note"], alternative: ["cd links", "wrong note", "right note", "cd ../rechts", "right answer"] },
  "oefenen-mkdir": { incorrect: ["mkdir week1"], alternative: ["cd vakken/taal", "mkdir week1"] },
  "challenge-website": { incorrect: ["mkdir kleuren", "mkdir logo"], alternative: ["mkdir website/beeld/logo", "cd website/stijl", "mkdir kleuren"] },
  "challenge-band": { incorrect: ["cd band", "cd muziek", "mkdir demo", "mkdir zomer"], alternative: ["cd band/optredens", "mkdir zomer", "cd ../muziek", "mkdir demo"] },
};

/** Completing a name with Tab needs names that start alike, so that step has its own folder. The step after it goes back. */
export const terminalFreshStart = ["uitleg-tab", "uitleg-terug"];
