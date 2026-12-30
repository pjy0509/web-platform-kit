import {ANDROID_DESKTOP_SITE} from "../common/get-global";
import {state} from "../state";
import {lookupOriginalUserAgent} from "./desktop-site";
import {parseFromHighEntropyValues} from "./merge-values";

let refinement: number = 0;

export function refine(): Promise<void> {
    const id: number = ++refinement;
    const hints: Promise<void> = parseFromHighEntropyValues();
    const original: Promise<void> | null = ANDROID_DESKTOP_SITE ? lookupOriginalUserAgent() : null;
    const answers: Promise<void> = original === null ? hints : hints.then(function (): Promise<void> | void {
        // An Android laptop sends the same UA, but its own hints are the real ones already.
        if (state.highEntropyValues === null || !/android/i.test(state.highEntropyValues.platform) || state.highEntropyValues.platformVersion === '' || state.highEntropyValues.model === '') return original;
    });

    return answers.then(function (): void {
        // An override and a `reset()` may have started another one since.
        if (id !== refinement) return;

        state.refined = true;
        state.parsedCache = null;
    });
}
