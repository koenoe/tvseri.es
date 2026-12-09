import SwiftUI

/// The caption under a field: white/60, or the username hint's tone.
struct SettingsFieldNote: View {
    let text: String
    var tone: UsernameTone = .neutral

    enum UsernameTone {
        case neutral, ok, bad
    }

    var body: some View {
        Text(text)
            .kitFont(.caption)
            .foregroundStyle(.white.opacity(opacity))
            .fixedSize(horizontal: false, vertical: true)
    }

    private var opacity: Double {
        switch tone {
        case .neutral: 0.6
        case .ok: 0.85
        case .bad: 1
        }
    }
}
