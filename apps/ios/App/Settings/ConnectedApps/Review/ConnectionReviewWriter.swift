import Core

/// The review list's writes (the web's `useServiceReview`): a fix or Skip
/// closes its item at the tap and rolls it back, with the error, if the
/// server refused; the server's answer then settles the list (what
/// closed, what it asks again) and says the toast. A write that stopped
/// part-way brings back what didn't close.
@MainActor
struct ConnectionReviewWriter {
    let service: String
    let model: AppModel
    let data: SettingsData
    let toast: ToastCenter?
    /// The page's error words ("couldn't reach …")
    let unreachable: String?

    func fix(_ item: ConnectionReview.Item, pick: ConnectionReview.Pick, label: String?) {
        guard let before = data.connectionDetails[service]?.review else { return }
        data.updateReview(service) { $0.closing(item) }
        Task {
            do throws(LoadError) {
                let reply = try await model.resolveReview(service, entries: item.entries, pick: pick, label: label)
                // Part-way: what didn't close comes back where it was
                if reply.failed != nil { data.restoreReview(before, service: service) }
                data.updateReview(service) { $0.settling(closed: reply.closed, open: reply.open) }
                said(reply.toast, failed: reply.failed)
            } catch {
                data.restoreReview(before, service: service)
                failed(error)
            }
        }
    }

    func skip(_ item: ConnectionReview.Item) {
        guard let before = data.connectionDetails[service]?.review else { return }
        data.updateReview(service) { $0.closing(item) }
        Task {
            do throws(LoadError) {
                let reply = try await model.dismissReview(service, keys: item.entries.map(\.key), title: item.title)
                if reply.failed != nil { data.restoreReview(before, service: service) }
                data.updateReview(service) { $0.settling(closed: reply.closed) }
                said(reply.toast, failed: reply.failed)
            } catch {
                data.restoreReview(before, service: service)
                failed(error)
            }
        }
    }

    /// After its confirm: the group's items leave as the server answers
    func skipAll(_ group: ConnectionReview.Group.Kind) {
        Task {
            do throws(LoadError) {
                let reply = try await model.dismissAllReview(service, group: group)
                data.updateReview(service) { $0.skippingAll(group, closed: reply.closed) }
                toast?.show(reply.toast, isError: false)
            } catch {
                failed(error)
            }
        }
    }

    /// Show more: the next page, or with no cursor the first again (what a
    /// sync added since)
    func more() async {
        guard let review = data.connectionDetails[service]?.review else { return }
        do throws(LoadError) {
            let page = try await model.loadReviewPage(service, cursor: review.nextCursor)
            data.updateReview(service) { $0.adding(page) }
        } catch {
            failed(error)
        }
    }

    private func said(_ words: String?, failed: String?) {
        if let failed {
            toast?.show(failed, isError: true)
        } else if let words {
            toast?.show(words, isError: false)
        }
    }

    private func failed(_ error: LoadError) {
        if error.endedSession {
            toast?.showSignIn()
        } else if let unreachable {
            toast?.show(unreachable, isError: true)
        }
    }
}
