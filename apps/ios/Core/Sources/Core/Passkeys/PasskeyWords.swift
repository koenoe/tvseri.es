import Foundation

/// Settings' Passkeys in the web's words (`AppPasskeysSchema`'s `words`), so
/// a wording change never waits on a release. The static ones only: the app
/// words the days after `dates`' words, and keeps "Remove {name}?" as a
/// format of its own.
public struct PasskeyWords: Codable, Sendable, Equatable {
    /// The Add card: its button, its line below the limit and at it.
    public struct Add: Codable, Sendable, Equatable {
        public var action: String
        public var limit: String
        public var line: String
        public var title: String

        public init(action: String, limit: String, line: String, title: String) {
            self.action = action
            self.limit = limit
            self.line = line
            self.title = title
        }
    }

    /// "Added Nov 3 · Last used yesterday": the words before each day.
    public struct Dates: Codable, Sendable, Equatable {
        public var added: String
        public var lastUsed: String
        public var unused: String

        public init(added: String, lastUsed: String, unused: String) {
            self.added = added
            self.lastUsed = lastUsed
            self.unused = unused
        }

        /// Until an answer brings the web's (one kept from an older server).
        public static let fallback = Dates(added: "Added", lastUsed: "Last used", unused: "Not used yet")
    }

    /// The toast once a step is done.
    public struct Done: Codable, Sendable, Equatable {
        public var add: String
        public var remove: String
        public var rename: String

        public init(add: String, remove: String, rename: String) {
            self.add = add
            self.remove = remove
            self.rename = rename
        }
    }

    public struct Empty: Codable, Sendable, Equatable {
        public var body: String
        public var title: String

        public init(body: String, title: String) {
            self.body = body
            self.title = title
        }
    }

    /// The toast when a step fails.
    public struct Errors: Codable, Sendable, Equatable {
        public var addFailed: String
        public var alreadyAdded: String
        public var gone: String
        public var notVerified: String
        /// 403 `ReauthRequired`: the sign-in is too old to add one.
        public var reauth: String
        public var removeFailed: String
        public var renameFailed: String

        public init(
            addFailed: String,
            alreadyAdded: String,
            gone: String,
            notVerified: String,
            reauth: String,
            removeFailed: String,
            renameFailed: String
        ) {
            self.addFailed = addFailed
            self.alreadyAdded = alreadyAdded
            self.gone = gone
            self.notVerified = notVerified
            self.reauth = reauth
            self.removeFailed = removeFailed
            self.renameFailed = renameFailed
        }
    }

    /// Remove's confirm: its button and its message.
    public struct Remove: Codable, Sendable, Equatable {
        public var confirm: String
        public var message: String

        public init(confirm: String, message: String) {
            self.confirm = confirm
            self.message = message
        }
    }

    public var add: Add
    public var dates: Dates
    public var done: Done
    public var empty: Empty
    public var errors: Errors
    public var lede: String
    /// The action beside `errors.reauth`: a fresh sign-in.
    public var reauthAction: String
    public var remove: Remove

    public init(
        add: Add,
        dates: Dates,
        done: Done,
        empty: Empty,
        errors: Errors,
        lede: String,
        reauthAction: String,
        remove: Remove
    ) {
        self.add = add
        self.dates = dates
        self.done = done
        self.empty = empty
        self.errors = errors
        self.lede = lede
        self.reauthAction = reauthAction
        self.remove = remove
    }
}
