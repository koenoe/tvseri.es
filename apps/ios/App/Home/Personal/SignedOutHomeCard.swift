import AuthenticationServices
import Core
import SwiftUI

/// Signed-out Home card (`Signed-out-home.dc.html`, `Menu-signed-out.dc.html`):
/// sits in Continue watching's slot directly beneath the Spotlight when signed
/// out. Stacked closed/tall; horizontal row open wide.
struct SignedOutHomeCard: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            SectionHeader(verbatim: "Continue watching", style: .row)
            card
        }
        .padding(.horizontal, Spacing.page)
    }

    private var card: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let layout = kitWide
            ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s24))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s16))
        return layout {
            copy
                .frame(maxWidth: kitWide ? 440 : .infinity, alignment: .leading)
            if kitWide {
                Spacer(minLength: 0)
            }
            VStack(alignment: kitWide ? .trailing : .center, spacing: Spacing.s8) {
                signInButton
                    .frame(maxWidth: kitWide ? nil : .infinity)
                    .fixedSize(horizontal: kitWide, vertical: false)
                Text("New here? Signing in creates your account.")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .multilineTextAlignment(kitWide ? .trailing : .center)
            }
        }
        .padding(.vertical, Spacing.s16)
        .padding(.leading, kitWide ? Spacing.s24 : Spacing.s16)
        .padding(.trailing, Spacing.s16)
        .background(.white.opacity(0.05), in: shape)
        .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 1) }
    }

    private var copy: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text("Sign in to see your series")
                .kitFont(.title3)
                .foregroundStyle(.white)
            Text("What to watch next, what you’ve started and when your series continue.")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var signInButton: some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            if model.isSigningIn {
                HStack(spacing: Spacing.s8) {
                    ProgressView()
                        .controlSize(.small)
                        .tint(Color.ink)
                    Text("Sign in")
                }
            } else {
                Label("Sign in", systemImage: "person")
            }
        }
        .buttonStyle(.primaryCapsule)
        .disabled(model.isSigningIn)
    }
}
