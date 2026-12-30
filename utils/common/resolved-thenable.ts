export function resolvedThenable(): Promise<void> {
    if (typeof Promise === 'function') return Promise.resolve();

    const thenable: { then: Function; catch: Function; finally: Function } = {
        then: function (onFulfilled?: (value: void) => unknown): unknown {
            if (typeof onFulfilled === 'function') onFulfilled(undefined);

            return thenable;
        },
        catch: function (): unknown {
            return thenable;
        },
        finally: function (onFinally?: () => void): unknown {
            if (typeof onFinally === 'function') onFinally();

            return thenable;
        },
    };

    return thenable as unknown as Promise<void>;
}
