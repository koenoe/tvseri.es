import SwiftUI

/// A `Picture` still loading, read by the plate behind it
/// (`posterDropShadow`): the loading frame sets it, and Kingfisher takes the
/// frame away in the transaction that fades the image in, so the plate fades
/// in with the image. A memory hit never shows the frame: plate and image are
/// there on the first frame.
struct PictureLoading: PreferenceKey {
    static let defaultValue = false

    static func reduce(value: inout Bool, nextValue: () -> Bool) {
        value = value || nextValue()
    }
}
