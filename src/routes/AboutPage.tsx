import type { ParentProps } from "solid-js";

import { PageHead } from "./PageHead";

/** What the app is, what it remembers and who made it. */
export function AboutPage() {
    return (
        <main>
            <PageHead
                title="Om Stryket"
                description="Vad Stryket är, hur det fungerar, vad som sparas och vem som har gjort det."
                searchablePath="/om"
            />
            <h1 class="text-3xl/9 font-bold">Om Stryket</h1>
            <p class="mt-3">
                Stryket är för er som tippar Stryktipset tillsammans. I stället för att skicka
                skärmdumpar i chatten fyller alla i sina förslag på samma kupong, och ni ser direkt
                var ni är överens.
            </p>

            <Heading>Så fungerar det</Heading>
            <ol class="mt-3 grid list-decimal gap-1 pl-5">
                <li>Skapa en kupong för veckans omgång.</li>
                <li>Dela länken med de andra. Ingen behöver ett konto.</li>
                <li>Alla fyller i sitt förslag, och ändringar syns direkt hos de andra.</li>
                <li>En av er lämnar in spelet hos Svenska Spel.</li>
            </ol>

            <Heading>Vad som sparas</Heading>
            <p class="mt-3">
                Namn och tips på en kupong sparas tills vidare. Alla som har länken kan se dem, och
                ändra dem fram till spelstopp. Sedan går de inte att ta bort, så skriv gärna bara
                ett förnamn eller smeknamn. Kuponger visas inte i sökmotorer.
            </p>
            <p class="mt-3">
                Listan över dina kuponger sparas bara på din enhet, så ingen annan ser den. Enheten
                kommer också ihåg vem du är på varje kupong.
            </p>

            <Heading>Inte en del av Svenska Spel</Heading>
            <p class="mt-3">
                Stryket är ett fristående hobbyprojekt. Här kan du inte lämna in spel eller satsa
                pengar. Omgångar, odds och Svenska folket hämtas från Svenska Spels odokumenterade
                API, så det kan sluta fungera utan förvarning.
            </p>
            <p class="mt-3">
                Åldersgränsen för att spela är 18 år. Behöver du hjälp med ditt spelande finns{" "}
                <TextLink href="https://stodlinjen.se/">Stödlinjen</TextLink>.
            </p>

            <Heading>Vem har gjort det?</Heading>
            <p class="mt-3">
                <TextLink href="https://obusk.se/">Oscar Busk</TextLink>, till största delen med
                hjälp av AI. Koden finns på{" "}
                <TextLink href="https://github.com/oBusk/stryket">GitHub</TextLink>.
            </p>

            <p class="mt-8">
                <a href="/" class="inline-block button-plain">
                    Till startsidan
                </a>
            </p>
        </main>
    );
}

function Heading(props: ParentProps) {
    return <h2 class="mt-8 text-2xl/7 font-bold">{props.children}</h2>;
}

function TextLink(props: ParentProps<{ href: string }>) {
    return (
        <a href={props.href} class="font-semibold underline">
            {props.children}
        </a>
    );
}
