import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { readStock } from "./lib/inventory";

beforeEach(() => { location.hash = "#/"; });

async function addIvoryM(user: ReturnType<typeof userEvent.setup>) {
  const card = screen.getByRole("heading", { name: "Ivory Shirt Dress" }).closest("article")!;
  await user.click(within(card).getByLabelText("M"));
  await user.click(within(card).getByRole("button", { name: "Add to bag" }));
}

describe("guest shopping flow", () => {
  it("bag to confirmation without an account, with delivery fee and dates shown before ordering", async () => {
    const user = userEvent.setup();
    render(<App />);
    await addIvoryM(user);
    expect(screen.getByRole("link", { name: /your bag, 1 items/i })).toBeInTheDocument();

    location.hash = "#/cart";
    await screen.findByRole("heading", { name: "Your bag" });
    expect(screen.getByRole("button", { name: /choose your delivery area/i })).toBeDisabled();
    expect(screen.getByText(/pay the courier when the parcel arrives/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Deliver to"), "Sylhet");
    expect(screen.getByText("Delivery fee").nextSibling).toHaveTextContent("৳130");
    expect(screen.getByText("Outside Dhaka")).toBeInTheDocument();
    expect(screen.getByText(/add ৳1,810 more for free delivery/i)).toBeInTheDocument();
    expect(screen.getByText("Pay on delivery").nextSibling).toHaveTextContent("৳3,320");

    await user.click(screen.getByRole("link", { name: "Checkout as guest" }));
    await screen.findByRole("heading", { name: "Checkout" });

    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please fix the highlighted fields.");
    expect(screen.getByText(/11-digit mobile number/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Full name/), "Nila Rahman");
    await user.type(screen.getByLabelText(/^Mobile number/), "01712345678");
    await user.type(screen.getByLabelText(/^Full address/), "House 4, Road 7, Zindabazar");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    await screen.findByRole("heading", { name: "Thank you, Nila" });
    expect(screen.getByText(/phones 01712345678 before delivery/i)).toBeInTheDocument();
    expect(screen.getByText("৳3,320 in cash")).toBeInTheDocument();
    expect(readStock()["kumudini-ivory"].M).toBe(3);
    expect(screen.getByRole("link", { name: /your bag, 0 items/i })).toBeInTheDocument();
  });

  it("tells the shopper when someone else bought the last piece, and takes nothing", async () => {
    const user = userEvent.setup();
    render(<App />);
    const card = screen.getByRole("heading", { name: "Forest Anarkali" }).closest("article")!;
    await user.click(within(card).getByLabelText("L"));
    await user.click(within(card).getByRole("button", { name: "Add to bag" }));

    location.hash = "#/cart";
    await screen.findByRole("heading", { name: "Your bag" });
    await user.selectOptions(screen.getByLabelText("Deliver to"), "Dhaka city");
    await user.click(screen.getByRole("link", { name: "Checkout as guest" }));
    await screen.findByRole("heading", { name: "Checkout" });
    await user.type(screen.getByLabelText(/^Full name/), "Nila Rahman");
    await user.type(screen.getByLabelText(/^Mobile number/), "01712345678");
    await user.type(screen.getByLabelText(/^Full address/), "House 4, Road 7, Dhanmondi");

    // another buyer takes the last Anarkali in L before this shopper submits
    const stock = readStock();
    stock["kumudini-forest"].L = 0;
    localStorage.setItem("nk.inventory.v1", JSON.stringify(stock));

    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Forest Anarkali \(L\): just sold out/);
    expect(screen.getByRole("heading", { name: "Checkout" })).toBeInTheDocument();
  });

  it("the sold-out size cannot be picked", () => {
    render(<App />);
    const card = screen.getByRole("heading", { name: "Rose Block-Print Midi" }).closest("article")!;
    expect(within(card).getByLabelText(/S \(sold out\)/)).toBeDisabled();
  });
});
