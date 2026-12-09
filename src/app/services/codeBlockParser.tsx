import { ExtraProps, Options } from "react-markdown";
import { Profile } from "./userService";
import MultiCodeView from '../components/multi-code-view/MultiCodeView';
import { ClassAttributes, HTMLAttributes } from "react";

export function mdCodeBlockParser(codeProps: (ClassAttributes<HTMLElement> & HTMLAttributes<HTMLElement> & ExtraProps), profile: Profile): JSX.Element {
    const { children, className, node: _node, ...rest } = codeProps;

    // Inline `code` spans have no language class and no newline: keep them inline.
    if (!className?.startsWith("language-") && !String(children ?? "").includes("\n")) {
        return <code className={className} {...rest}>{children}</code>;
    }

    let langs = className ? className.split('-')[1].split(',') : [];
    let examples = children ? (children as string).split('\n%%\n') : [];
    let out: string

    if (langs[langs.length - 1] == "out" && examples.length == langs.length) {
        langs.pop()
        out = examples.pop()
    }

    return (
        <MultiCodeView selected={profile ? profile.preferredLanguage : undefined} langs={langs} codeSamples={examples} output={out} />
    );
}
