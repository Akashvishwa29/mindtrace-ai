import type { WorkedSolution } from "./types";

export const PUBLIC_CONCEPT_CARD = {
  title: "Binary Search",
  learningObjective:
    "Explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.",
  howItWorks: [
    "Initialise low to the first index (0) and high to the last index (n - 1).",
    "Calculate the middle index: mid = floor((low + high) / 2).",
    "Compare array[mid] with target:",
    "  • If array[mid] == target, the element has been found.",
    "  • If array[mid] < target, search the right half by updating low = mid + 1.",
    "  • If array[mid] > target, search the left half by updating high = mid - 1.",
    "Repeat while low <= high. If low > high, the target is not present.",
  ],
  importantPoints: [
    "The input must be sorted in ascending order.",
    "Array indexing starts from zero.",
    "Each iteration eliminates approximately half of the remaining search range.",
    "Time complexity: O(log n); Auxiliary space (iterative): O(1).",
    "All array elements are distinct.",
  ],
  practiceProblem: {
    array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
    target: 31,
    expectedPoints: [
      "The initial values of low and high.",
      "The mid index and corresponding array element in every iteration.",
      "How low or high changes after each comparison.",
      "The final index at which the target is found.",
      "The number of middle elements inspected.",
    ],
  },
} as const;

/**
 * Server-only worked solution. Never expose to the client until the run ends
 * with an authorized solution reveal or successful completion.
 */
export const SERVER_WORKED_SOLUTION: WorkedSolution = {
  steps: [
    {
      iteration: 1,
      low: 0,
      high: 8,
      mid: 4,
      arrayMid: 23,
      decision: "31 is greater than 23. Discard left half and set low = 5.",
    },
    {
      iteration: 2,
      low: 5,
      high: 8,
      mid: 6,
      arrayMid: 38,
      decision: "31 is smaller than 38. Discard right half and set high = 5.",
    },
    {
      iteration: 3,
      low: 5,
      high: 5,
      mid: 5,
      arrayMid: 31,
      decision: "array[5] equals 31. Target found at index 5.",
    },
  ],
  midSequence: [4, 6, 5],
  finalIndex: 5,
  inspectedCount: 3,
  summaryExplanation:
    "Start with low = 0, high = 8. Iteration 1 checks mid = 4 (23 < 31), updating low = 5. Iteration 2 checks mid = 6 (38 > 31), updating high = 5. Iteration 3 checks mid = 5 (31 == 31), finding the target at index 5 after inspecting 3 middle elements.",
};
