/// An icon the server names for a fact (`AppIconSchema`): both apps draw the
/// glyph of that name, so which icon a fact gets is the server's one rule.
/// One a later server adds is `unknown`: its text draws without an icon.
public enum AppIcon: String, OpenEnum, CaseIterable {
    case briefcase, calendar, clock, eye, flag, globe, language, network, onAir, pin, rule, season, star, tag, trending, user, users
    case variantBuilding, variantBurst, variantFilmStrip, variantHourglass, variantT, variantTv
    case unknown
}
