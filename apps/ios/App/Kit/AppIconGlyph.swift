import Core

extension AppIcon {
    /// The glyph of the icon the server names, at the meta line's 13 pt (the
    /// web's `GLYPH_BY_NAME`): every fact line draws its icons from here.
    /// One this build doesn't know draws its text without one.
    var glyph: Glyph? {
        switch self {
        case .briefcase: .briefcase13
        case .calendar: .calendar13
        case .clock: .clock13
        case .eye: .eye13
        case .flag: .flag13
        case .globe: .globe13
        case .language: .language13
        case .network: .network13
        case .onAir: .onAir13
        case .pin: .pin13
        case .rule: .rule13
        case .season: .season13
        case .star: .star13
        case .tag: .tag13
        case .trending: .trending13
        case .user: .user13
        case .users: .users13
        case .variantBuilding: .variantBuilding13
        case .variantBurst: .variantBurst13
        case .variantFilmStrip: .variantFilmStrip13
        case .variantHourglass: .variantHourglass13
        case .variantT: .variantT13
        case .variantTv: .variantTv13
        case .unknown: nil
        }
    }
}
