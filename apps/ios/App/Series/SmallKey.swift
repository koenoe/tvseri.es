import AuthenticationServices
import Core
import SwiftUI

/// A key in the row: its icon over its label.
struct SmallKey: View {
    let title: LocalizedStringResource
    let glyph: Glyph
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: Spacing.s8) {
                Image(glyph.image(bold: false))
                Text(title)
                    .kitFont(.caption, weight: .medium)
                    .multilineTextAlignment(.center)
            }
            .foregroundStyle(Color.rkW80)
            .padding(.horizontal, Spacing.s8)
            .padding(.top, 22)
            .padding(.bottom, Spacing.s12)
            .frame(maxWidth: .infinity, minHeight: 104, alignment: .top)
        }
        .buttonStyle(RemoteKeyStyle())
    }
}
