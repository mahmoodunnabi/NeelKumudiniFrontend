import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { readOutbox } from "./lib/email";

beforeEach(() => { location.hash = "#/"; });

const go = async (hash: string) => { location.hash = hash; };

describe("accounts, emails and reset in the UI", () => {
  it("register, order while signed in, see it under Account, and get the confirmation email", async () => {
    const user = userEvent.setup();
    render(<App />);
    await go("#/register");
    await user.type(await screen.findByLabelText(/^Email/), "nila@example.com");
    await user.type(screen.getByLabelText(/^Password/), "my-password-1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("heading", { name: "Your account" });
    expect(screen.getByText(/No orders yet/)).toBeInTheDocument();

    await go("#/");
    const card = (await screen.findByRole("heading", { name: "Ivory Shirt Dress" })).closest("article")!;
    await user.click(within(card).getByLabelText("M"));
    await user.click(within(card).getByRole("button", { name: "Add to bag" }));
    await go("#/cart");
    await user.selectOptions(await screen.findByLabelText("Deliver to"), "Dhaka city");
    await user.click(screen.getByRole("link", { name: "Checkout as guest" }));
    await screen.findByRole("heading", { name: "Checkout" });
    expect(screen.getByLabelText(/^Email/)).toHaveValue("nila@example.com"); // prefilled from the account
    await user.type(screen.getByLabelText(/^Full name/), "Nila Rahman");
    await user.type(screen.getByLabelText(/^Mobile number/), "01712345678");
    await user.type(screen.getByLabelText(/^Full address/), "House 4, Road 7, Dhanmondi");
    await user.click(screen.getByRole("button", { name: "Place order" }));
    await screen.findByRole("heading", { name: "Thank you, Nila" });
    expect(readOutbox()[0].subject).toMatch(/^Your Neel Kumudini order NK-/);

    await go("#/account");
    await screen.findByRole("heading", { name: "Your account" });
    expect(await screen.findByRole("link", { name: /^NK-/ })).toBeInTheDocument();
    expect(screen.getByText(/1 items · arrives/)).toBeInTheDocument();
  });

  it("forgot password to new password, using the link from the mailbox", async () => {
    const user = userEvent.setup();
    const { register, signOut } = await import("./lib/auth");
    await register("nila@example.com", "old-password-1");
    signOut();
    render(<App />);
    await go("#/forgot");
    await user.type(await screen.findByLabelText(/^Email/), "nila@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/If there is an account for nila@example.com/);

    const link = /#\/reset\/[A-Za-z0-9_-]+/.exec(readOutbox()[0].text)![0];
    await go(link);
    await user.type(await screen.findByLabelText(/^New password/), "new-password-2");
    await user.type(screen.getByLabelText(/^Type it again/), "different-one");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    await user.clear(screen.getByLabelText(/^Type it again/));
    await user.type(screen.getByLabelText(/^Type it again/), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    await screen.findByRole("heading", { name: "Sign in" });
    await user.type(screen.getByLabelText(/^Email/), "nila@example.com");
    await user.type(screen.getByLabelText(/^Password/), "old-password-1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("do not match");
    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), "new-password-2");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("heading", { name: "Your account" });

    await go(link);
    expect(await screen.findByRole("heading", { name: "This link no longer works" })).toBeInTheDocument();
  });

  it("an unknown email gets the same message and no email is sent", async () => {
    const user = userEvent.setup();
    render(<App />);
    await go("#/forgot");
    await user.type(await screen.findByLabelText(/^Email/), "ghost@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/If there is an account for ghost@example.com/);
    expect(readOutbox()).toHaveLength(0);
  });

  it("guest orders are not attached to an account that registers later", async () => {
    const { placeOrder, ordersFor } = await import("./lib/checkout");
    const { register } = await import("./lib/auth");
    const r = await placeOrder([{ productId: "kumudini-indigo", size: "M", qty: 1 }],
      { name: "Nila Rahman", phone: "01712345678", email: "nila@example.com", district: "Dhaka city", address: "House 4, Road 7, Dhanmondi", note: "" });
    expect(r.ok).toBe(true);
    await register("nila@example.com", "my-password-1");
    expect(ordersFor("nila@example.com")).toEqual([]);
  });
});
