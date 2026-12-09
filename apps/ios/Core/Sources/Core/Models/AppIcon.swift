/// An icon the server names for a fact (`AppIconSchema`): both apps draw the
/// glyph of that name, so which icon a fact gets is the server's one rule.
/// One a later server adds is `unknown`: its text draws without an icon.
public enum AppIcon: String, OpenEnum, CaseIterable {
    case calendar, clock, flag, network, onAir, season, tag, users, variantBurst
    case unknown
}
