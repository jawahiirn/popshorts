// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import {
  AppShell, CreateScreen, FailedScreen, FirstVisitScreen, LibraryScreen, MakingScreen, MarketingScreen, MessageScreen, Panel, PrivacyScreen, WatchScreen,
} from "@popshorts/ui";
import type { SceneView, StepStatus } from "@popshorts/ui";
import { failedVideo, libraryVideos, makingVideo, readyVideo } from "./sample";

afterEach(cleanup);

async function violations(container: HTMLElement) {
  // jsdom has no layout, so colour contrast is checked on the real pages instead.
  const result = await axe.run(container, {
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`);
}

describe("CreateScreen", () => {
  it("says what the button does and costs, and submits the sentence", () => {
    const onCreate = vi.fn();
    render(<CreateScreen costCredits={10} onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText(/about/), { target: { value: "a cat in a hat" } });
    fireEvent.change(screen.getByLabelText(/Tell me a/), { target: { value: "comedy" } });
    fireEvent.click(screen.getByRole("button", { name: "Make video, 10 credits" }));
    expect(onCreate).toHaveBeenCalledWith({ kind: "comedy", topic: "a cat in a hat", seconds: 30, style: "watercolour", voice: "storyteller", language: "en", captions: "boxes", music: "none" });
  });

  it("recolours the stage with the kind of story", () => {
    const { container } = render(<CreateScreen costCredits={10} onCreate={() => {}} />);
    fireEvent.change(screen.getByLabelText(/Tell me a/), { target: { value: "thriller" } });
    expect(container.querySelector("form")?.getAttribute("data-story")).toBe("thriller");
  });

  it("does not submit an empty topic and says why", () => {
    const onCreate = vi.fn();
    render(<CreateScreen costCredits={10} onCreate={onCreate} />);
    fireEvent.change(screen.getByLabelText(/about/), { target: { value: "  " } });
    expect((screen.getByRole("button", { name: /Make video/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Say what it is about first.")).toBeTruthy();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("marks the chosen drawing style", () => {
    render(<CreateScreen costCredits={10} onCreate={() => {}} />);
    const comic = screen.getByRole("button", { name: /Comic/ });
    expect(comic.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(comic);
    expect(comic.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Watercolour/ }).getAttribute("aria-pressed")).toBe("false");
  });

  it("has no axe violations", async () => {
    const { container } = render(<CreateScreen costCredits={10} onCreate={() => {}} />);
    expect(await violations(container)).toEqual([]);
  });
});

describe("Panel", () => {
  const statuses: StepStatus[] = ["waiting", "queued", "running", "succeeded", "failed", "canceled"];
  const labels: Record<StepStatus, string> = {
    waiting: "Waiting", queued: "Up next", running: "Drawing", succeeded: "Drawn", failed: "No picture", canceled: "Stopped",
  };
  it.each(statuses)("shows the %s state in words", (status) => {
    const scene: SceneView = { id: "a", index: 2, line: "A line.", status, sample: "beam" };
    render(<ol><Panel scene={scene} style="comic" /></ol>);
    expect(screen.getByText("A line.")).toBeTruthy();
    if (status === "succeeded") {
      expect(screen.getByRole("img").getAttribute("aria-label")).toContain("Sample picture");
    } else {
      expect(screen.getByText(labels[status])).toBeTruthy();
    }
  });
});

describe("MakingScreen", () => {
  it("names the real step and lists every step without a percentage", () => {
    const { container } = render(<MakingScreen video={makingVideo} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Drawing scene 4 of 5");
    const steps = within(screen.getByRole("region", { name: "Steps" }));
    expect(steps.getByText("Pictures, 3 of 5")).toBeTruthy();
    expect(steps.getByText("Captions, waiting")).toBeTruthy();
    expect(container.textContent).not.toMatch(/%/);
    expect(screen.getByText("Second try. The image service was busy.")).toBeTruthy();
  });
  it("has no axe violations", async () => {
    const { container } = render(<MakingScreen video={makingVideo} />);
    expect(await violations(container)).toEqual([]);
  });
});

describe("FailedScreen", () => {
  it("says what failed, what was kept, what it cost and what to press", () => {
    const onRetry = vi.fn();
    render(<FailedScreen video={failedVideo} libraryHref="/library" onRetry={onRetry} onEditLine={() => {}} />);
    const alert = screen.getByRole("alert").textContent ?? "";
    expect(alert).toMatch(/safety filter/);
    expect(alert).toMatch(/saved/);
    expect(alert).toMatch(/no credits were taken/);
    expect(alert).toMatch(/Retry scene 4/);
    fireEvent.click(screen.getByRole("button", { name: "Retry scene 4" }));
    expect(onRetry).toHaveBeenCalledWith(4);
  });
  it("lets the user change the wording of the failed scene only", () => {
    const onEditLine = vi.fn();
    render(<FailedScreen video={failedVideo} libraryHref="/library" onRetry={() => {}} onEditLine={onEditLine} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    const box = screen.getByRole("textbox", { name: "Scene 4 wording" });
    fireEvent.change(box, { target: { value: "A new line." } });
    fireEvent.blur(box);
    expect(onEditLine).toHaveBeenCalledWith("s4", "A new line.");
  });
  it("has no axe violations", async () => {
    const { container } = render(<FailedScreen video={failedVideo} libraryHref="/library" onRetry={() => {}} onEditLine={() => {}} />);
    expect(await violations(container)).toEqual([]);
  });
});

describe("WatchScreen", () => {
  it("puts the player in its slot and picks scenes", () => {
    const onPick = vi.fn();
    render(<WatchScreen video={readyVideo} createHref="/" player={<div data-testid="player" />} currentScene={5} onPickScene={onPick} />);
    expect(screen.getByTestId("player")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Scene 5" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Scene 2" }));
    expect(onPick).toHaveBeenCalledWith(2);
  });
  it("offers Download only when it can", () => {
    const { rerender } = render(<WatchScreen video={readyVideo} createHref="/" player={null} />);
    expect(screen.queryByRole("button", { name: "Download MP4" })).toBeNull();
    const onDownload = vi.fn();
    rerender(<WatchScreen video={readyVideo} createHref="/" player={null} onDownload={onDownload} />);
    fireEvent.click(screen.getByRole("button", { name: "Download MP4" }));
    expect(onDownload).toHaveBeenCalled();
  });
  it("has no axe violations", async () => {
    const { container } = render(<WatchScreen video={readyVideo} createHref="/" player={<div />} currentScene={1} onPickScene={() => {}} />);
    expect(await violations(container)).toEqual([]);
  });
});

describe("LibraryScreen", () => {
  const hrefFor = () => "/x";
  it("shows each status with its actions", () => {
    const onDelete = vi.fn();
    render(<LibraryScreen videos={libraryVideos} hrefFor={hrefFor} onDelete={onDelete} createHref="/" />);
    expect(screen.getByText("Ready, 29 s, today")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Follow" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete Why an octopus has three hearts" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete My cat applies for a job" }));
    expect(onDelete).toHaveBeenCalledWith("sample-lib-cat");
  });
  it("designs the empty state", () => {
    render(<LibraryScreen videos={[]} hrefFor={hrefFor} onDelete={() => {}} createHref="/" />);
    expect(screen.getByRole("link", { name: "Make a video" })).toBeTruthy();
  });
  it("has no axe violations", async () => {
    const { container } = render(<LibraryScreen videos={libraryVideos} hrefFor={hrefFor} onDelete={() => {}} createHref="/" />);
    expect(await violations(container)).toEqual([]);
  });
});

describe("FirstVisitScreen and AppShell", () => {
  it("first visit says what 30 credits buy", () => {
    render(<FirstVisitScreen createHref="/" freeCredits={30} costCredits={10} />);
    expect(screen.getByText("30 credits, enough for 3 videos")).toBeTruthy();
  });
  it("marks the current page and the sample banner, with no axe violations", async () => {
    const { container } = render(
      <AppShell nav={[{ label: "New story", href: "/", current: true }, { label: "Shelf", href: "/library" }]} credits="30 credits" banner="Sample data.">
        <main><h1>Hi</h1></main>
      </AppShell>,
    );
    expect(screen.getByRole("link", { name: "New story" }).getAttribute("aria-current")).toBe("page");
    expect(await violations(container)).toEqual([]);
  });
});

describe("keyboard", () => {
  it("every control on every screen is a native, focusable element", () => {
    const screens = [
      <CreateScreen key="1" costCredits={10} onCreate={() => {}} />,
      <FailedScreen key="2" video={failedVideo} libraryHref="/l" onRetry={() => {}} onEditLine={() => {}} />,
      <LibraryScreen key="3" videos={libraryVideos} hrefFor={() => "/x"} onDelete={() => {}} createHref="/" />,
      <WatchScreen key="4" video={readyVideo} createHref="/" player={null} onDownload={() => {}} onPickScene={() => {}} />,
    ];
    for (const ui of screens) {
      const { container, unmount } = render(ui);
      const clickable = container.querySelectorAll("[onclick], [role=button]");
      expect(clickable).toHaveLength(0);
      container.querySelectorAll("button, a, select, textarea").forEach((el) => {
        expect(el.getAttribute("tabindex")).not.toBe("-1");
      });
      unmount();
    }
  });
});

describe("signed-out and message pages", () => {
  it("puts the given action in the header as a link", async () => {
    const { container } = render(<AppShell nav={[]} credits="" action={{ label: "Sign in", href: "/sign-in" }}>x</AppShell>);
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/sign-in");
    expect(await violations(container)).toEqual([]);
  });
  const demo = { src: "/demo/a.mp4", poster: "/demo/a.jpg", title: "A story", prompt: "a small boat", detail: "Bedtime story, 15 seconds" };
  it("shows real videos, the cost of signing up, a way to pause and a link to privacy, with no axe violations", async () => {
    vi.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue();
    const { container } = render(<MarketingScreen signInHref="/sign-in" privacyHref="/privacy" demos={[demo]} freeCredits={30} note="Sample videos for now." />);
    expect(screen.getAllByRole("link", { name: "Sign in to make a video, 30 free credits" })).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Your turn. What happens?" })).toBeNull();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Turn sound on" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    expect(screen.getByText("Sample videos for now.")).toBeTruthy();
    for (const name of ["Pick the voice, the language and the music", "Three caption looks", "Change one scene, keep the rest"]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy();
    }
    expect(screen.getByText("हिन्दी").getAttribute("lang")).toBe("hi");
    expect(await violations(container)).toEqual([]);
  });
  it("privacy gives the contact only when one is set", async () => {
    const { container, rerender } = render(<PrivacyScreen updated="today" />);
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<PrivacyScreen updated="today" contact="me@example.com" />);
    expect(screen.getByRole("link", { name: "me@example.com" })).toBeTruthy();
    expect(await violations(container)).toEqual([]);
  });
  it("the message page has a heading and its buttons", async () => {
    const { container } = render(<MessageScreen title="Nothing here" message="Gone."><button type="button">Front page</button></MessageScreen>);
    expect(screen.getByRole("heading", { level: 1, name: "Nothing here" })).toBeTruthy();
    expect(await violations(container)).toEqual([]);
  });
});

describe("changing a scene", () => {
  it("offers new words only once they differ, a redraw with an optional note, and says why a change was undone", async () => {
    const onEdit = vi.fn();
    const video = { ...readyVideo, editError: "The change did not work. Your video is as it was." };
    const { container } = render(<WatchScreen video={video} createHref="/" player={<div />} currentScene={2} onPickScene={() => {}} onEditScene={onEdit} />);
    expect(screen.getByRole("alert").textContent).toMatch(/as it was/);
    const words = screen.getByRole("button", { name: "Change the words, 1 credit" }) as HTMLButtonElement;
    expect(words.disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Scene 2 says" }), { target: { value: "A new line." } });
    fireEvent.click(words);
    expect(onEdit).toHaveBeenLastCalledWith(2, { line: "A new line." });
    fireEvent.change(screen.getByRole("textbox", { name: /different in the picture/ }), { target: { value: "snow" } });
    fireEvent.click(screen.getByRole("button", { name: "Redraw the picture, 1 credit" }));
    expect(onEdit).toHaveBeenLastCalledWith(2, { redraw: true, picture: "snow" });
    expect(await violations(container)).toEqual([]);
  });
});
