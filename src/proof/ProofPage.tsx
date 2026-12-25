import { query } from "@solidjs/router";
import { createMemo, For, Loading } from "solid-js";

import { getProbes, probeNow } from "./server";

const probesQuery = query(getProbes, "probes");

export function ProofPage() {
    const probes = createMemo(() => probesQuery());

    return (
        <main>
            <h1>Stryket, tekniskt prov</h1>
            <p>
                <a href="/kupong/prov">Öppna provkupongen</a>
            </p>
            <h2>Svar från Svenska Spel</h2>
            <button type="button" onClick={() => probeNow()}>
                Fråga nu
            </button>
            <Loading fallback={<p>Hämtar …</p>}>
                <table>
                    <thead>
                        <tr>
                            <th>Tid (UTC)</th>
                            <th>Källa</th>
                            <th>Status</th>
                            <th>ms</th>
                            <th>Innehåll</th>
                        </tr>
                    </thead>
                    <tbody>
                        <For each={probes()}>
                            {(probe) => (
                                <tr>
                                    <td>{probe.at}</td>
                                    <td>{probe.source === "timer" ? "Timer" : "Sidan"}</td>
                                    <td>{probe.status}</td>
                                    <td>{probe.ms}</td>
                                    <td>{probe.detail}</td>
                                </tr>
                            )}
                        </For>
                    </tbody>
                </table>
            </Loading>
        </main>
    );
}
