import Foundation

/// Tri-state visibility hint for `SeenBeforePrompt` computed once at entry to a
/// series page, matching web's `data-show-prompt` (`htmlHints.ts` +
/// `FirstTrackingPrompt.tsx` + `HeroSkeleton.tsx`).
public enum PromptHint: Equatable, Sendable {
    /// Reserve `PromptGhost` while loading and show `SeenBeforePrompt` when loaded.
    case show
    /// Definitely no prompt (unaired, already started/answered, or visitor dismissed).
    case hide
    /// Signed-in library not known yet (`data-show-prompt="unknown"` on web):
    /// suppress ghost AND lock hidden for this visit so the card never pops in late.
    case unknown
}

/// Which view fills the Seen-before prompt slot at a given render pass.
public enum PromptPresentation: Equatable, Sendable {
    case hidden
    case ghost
    case card
}

/// Pure rules deciding whether the Seen-before slot starts hidden, reserves
/// `PromptGhost`, or renders `SeenBeforePrompt` so neither false skeletons nor
/// late pop-in/collapse shifts can occur.
public enum PromptVisibility {
    /// Compute once on visit entry (and recompute only on series ID or auth phase change).
    public static func initialHint(
        signedIn: Bool,
        hasAiredHint: Bool,
        cachedMe: SeriesMe?,
        hasPromptLibrary: Bool,
        isPromptDone: Bool,
        visitorDismissed: Bool
    ) -> PromptHint {
        guard hasAiredHint else { return .hide }
        if !signedIn {
            return visitorDismissed ? .hide : .show
        }
        if let cachedMe {
            return cachedMe.askFirstTracking ? .show : .hide
        }
        guard hasPromptLibrary else { return .unknown }
        return isPromptDone ? .hide : .show
    }

    public static func presentation(
        signedIn: Bool,
        seriesLoading: Bool,
        hasPrompt: Bool,
        me: SeriesMe?,
        meFailed: Bool,
        hint: PromptHint,
        visitorDismissed: Bool
    ) -> PromptPresentation {
        guard hasPrompt else { return .hidden }
        if !signedIn {
            if visitorDismissed { return .hidden }
            return seriesLoading ? (hint == .show ? .ghost : .hidden) : .card
        }
        if let me {
            guard me.askFirstTracking else { return .hidden }
            if hint == .unknown { return .hidden }
            if seriesLoading { return hint == .show ? .ghost : .hidden }
            return .card
        }
        if meFailed { return .hidden }
        return hint == .show ? .ghost : .hidden
    }
}

/// The series a visitor dismissed the prompt on, kept on the device as a
/// comma list in `@AppStorage("promptDismissed")`.
extension PromptVisibility {
    public static func isDismissed(_ id: Int, in list: String) -> Bool {
        list.split(separator: ",").contains { Int($0) == id }
    }

    /// `list` with `id` added; unchanged when it's already there.
    public static func dismissing(_ id: Int, in list: String) -> String {
        if isDismissed(id, in: list) { return list }
        return list.isEmpty ? "\(id)" : "\(list),\(id)"
    }
}
