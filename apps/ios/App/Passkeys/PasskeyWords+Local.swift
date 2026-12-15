import Core
import Foundation

extension PasskeyWords {
    /// The app's own words, until an answer brings the web's (a list kept
    /// from an older server, or none yet: the loading page).
    static var local: PasskeyWords {
        PasskeyWords(
            add: Add(
                action: String(localized: .addPasskeyButton),
                limit: String(localized: .passkeyLimitLine),
                line: String(localized: .addPasskeyLine),
                title: String(localized: .addPasskey)
            ),
            dates: .fallback,
            done: Done(
                add: String(localized: .passkeyAdded),
                remove: String(localized: .passkeyRemoved),
                rename: String(localized: .passkeyRenamed)
            ),
            empty: Empty(
                body: String(localized: .passkeysEmptyBody),
                title: String(localized: .passkeysEmptyTitle)
            ),
            errors: Errors(
                addFailed: String(localized: .passkeyAddFailed),
                alreadyAdded: String(localized: .passkeyAlreadyAdded),
                gone: String(localized: .passkeyGone),
                notVerified: String(localized: .passkeyNotVerified),
                reauth: String(localized: .passkeyReauth),
                removeFailed: String(localized: .passkeyRemoveFailed),
                renameFailed: String(localized: .passkeyRenameFailed)
            ),
            lede: String(localized: .passkeysLede),
            reauthAction: String(localized: .signInAgain),
            remove: Remove(
                confirm: String(localized: .removePasskeyConfirm),
                message: String(localized: .removePasskeyMessage)
            )
        )
    }
}
