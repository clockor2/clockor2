import { oneSidedEmpiricalPValue, randomiseTipDates, runDateRandomisationReplicate, TipData } from "./dateRandomisation";
import { globalRootParallel } from "./bestFittingRoot";

// globalRootParallel() needs web workers, which are unavailable under jest.
// Replace it with a stub; its implementation is set in beforeEach because the
// CRA jest config resets mocks between tests.
jest.mock("./bestFittingRoot", () => ({
  globalRootParallel: jest.fn(),
}));

const tipNames = ["A", "B", "C", "D"];

const tipData: TipData = {
  A: { date: 2000, group: "0" },
  B: { date: 2000, group: "0" },
  C: { date: 2001, group: "0" },
  D: { date: 2002, group: "0" },
};

const fixedRng = () => 0;

describe("randomiseTipDates()", () => {
  test("Duchene-style randomisation keeps same-date tips together", () => {
    const randomised = randomiseTipDates(tipNames, tipData, "duchene", fixedRng);

    expect(randomised.A.date).toEqual(randomised.B.date);
    expect([randomised.A.date, randomised.C.date, randomised.D.date].sort()).toEqual([2000, 2001, 2002]);
  });

  test("Firth-style randomisation shuffles dates across individual tips", () => {
    const randomised = randomiseTipDates(tipNames, tipData, "firth", fixedRng);

    expect(tipNames.map(tip => randomised[tip].date).sort()).toEqual([2000, 2000, 2001, 2002]);
    expect(randomised.A.date).not.toEqual(randomised.B.date);
  });

  test("does not mutate original tipData", () => {
    const original = JSON.stringify(tipData);

    randomiseTipDates(tipNames, tipData, "duchene", fixedRng);
    randomiseTipDates(tipNames, tipData, "firth", fixedRng);

    expect(JSON.stringify(tipData)).toEqual(original);
  });
});

describe("oneSidedEmpiricalPValue()", () => {
  test("uses slope magnitude for positive observed slopes", () => {
    expect(oneSidedEmpiricalPValue(3, [-4, -2, 3, 4])).toBeCloseTo(4 / 5);
  });

  test("uses slope magnitude for negative observed slopes", () => {
    expect(oneSidedEmpiricalPValue(-3, [-4, -3, 2, 1])).toBeCloseTo(3 / 5);
  });
});

describe("runDateRandomisationReplicate()", () => {
  const nwk = "((A:1,B:2):1,(C:1,D:3):1);";
  const mockedGlobalRootParallel = globalRootParallel as jest.Mock;

  // Return the input tree unchanged, i.e. treat the given root as the best one
  beforeEach(() => mockedGlobalRootParallel.mockImplementation((nwk: string) => Promise.resolve(nwk)));

  test("passes the rate sign for tip ages through to the root search", async () => {
    await runDateRandomisationReplicate(nwk, tipData, "firth", "RMS", false, -1);

    expect(mockedGlobalRootParallel).toHaveBeenCalledTimes(1);
    const args = mockedGlobalRootParallel.mock.calls[0];
    expect(args[3]).toBe("RMS");
    expect(args[4]).toBe(false);
    expect(args[5]).toBe(-1);
  });

  test("uses a positive rate sign by default (forward dates)", async () => {
    await runDateRandomisationReplicate(nwk, tipData, "duchene", "R2", false);

    expect(mockedGlobalRootParallel.mock.calls[0][5]).toBe(1);
  });
});
