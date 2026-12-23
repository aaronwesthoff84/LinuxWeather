import { afterEach, describe, expect, it, vi } from "vitest";
import * as alertClient from "../data/alertClient";
import { getActiveAlerts } from "./alertService";

describe("alertService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("filters expired alerts and parses severity", async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 3600_000).toISOString();
    vi.spyOn(alertClient, "fetchUSAlerts").mockResolvedValue({
      features: [
        {
          id: "active-1",
          properties: {
            event: "Severe Thunderstorm Warning",
            severity: "Severe",
            expires: future,
          },
        },
        {
          id: "expired-1",
          properties: {
            event: "Old Advisory",
            severity: "Minor",
            expires: past,
          },
        },
      ],
    });

    const alerts = await getActiveAlerts(41.88, -87.63);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.id).toBe("active-1");
    expect(alerts[0]?.severity).toBe("Severe");
  });

  it("returns empty array when client fails", async () => {
    vi.spyOn(alertClient, "fetchUSAlerts").mockRejectedValue(new Error("boom"));
    expect(await getActiveAlerts(41.88, -87.63)).toEqual([]);
  });
});
