import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import BookingWorkspace from "./BookingWorkspace";
import {
  getChatThreads,
  getAiChatHistory,
  getGuideWalletSummary,
  getMyBookings,
  getPublicGuides,
} from "./services/api";

jest.mock("./services/api", () => ({
  getPublicGuides: jest.fn(),
  getMyBookings: jest.fn(),
  getChatThreads: jest.fn(),
  getGuideWalletSummary: jest.fn(),
  createDepositPayment: jest.fn(),
  getAiChatHistory: jest.fn().mockResolvedValue([]),
  sendAiChatMessage: jest.fn(),
  clearAiChatHistory: jest.fn(),
  confirmBookingCompletion: jest.fn(),
  submitBookingReview: jest.fn(),
}));

jest.mock("antd", () => {
  const React = require("react");
  const sanitizeProps = (props) => {
    const {
      dropdownClassName,
      onCalendarChange,
      options,
      listType,
      beforeUpload,
      fullscreen,
      ...rest
    } = props;
    return rest;
  };

  const Input = (props) => <input {...sanitizeProps(props)} />;
  const RangePicker = (props) => <input {...sanitizeProps(props)} />;
  const AutoComplete = ({ children, ...props }) => (
    <div {...sanitizeProps(props)}>{children}</div>
  );
  const DatePicker = {
    RangePicker,
  };

  return {
    Button: ({ children, ...props }) => (
      <button {...sanitizeProps(props)}>{children}</button>
    ),
    Card: ({ children, ...props }) => (
      <div {...sanitizeProps(props)}>{children}</div>
    ),
    Input,
    AutoComplete,
    Select: {
      Option: ({ children, ...props }) => (
        <option {...sanitizeProps(props)}>{children}</option>
      ),
    },
    Modal: ({ children, visible, ...props }) =>
      visible ? <div {...sanitizeProps(props)}>{children}</div> : null,
    Upload: {
      Dragger: ({ children, ...props }) => (
        <div {...sanitizeProps(props)}>{children}</div>
      ),
    },
    Calendar: ({ children, ...props }) => (
      <div {...sanitizeProps(props)}>{children}</div>
    ),
    DatePicker,
  };
});

jest.mock("./searchFilterModal", () => {
  return function MockSearchFilterModal() {
    return null;
  };
});

describe("traveler dashboard visibility", () => {
  beforeEach(() => {
    localStorage.clear();
    getPublicGuides.mockReset();
    getPublicGuides.mockResolvedValue([
      {
        id: "sample-guide",
        name: "Sample Guide",
        location: "TP. Hồ Chí Minh",
        avatar: "/guide.jpg",
        rating: 5,
        reviews: 1,
        bio: "Local guide",
        tags: ["Culture"],
        rate: 30,
        languages: ["English"],
      },
    ]);
    getMyBookings.mockResolvedValue([]);
    getChatThreads.mockResolvedValue([]);
    getGuideWalletSummary.mockResolvedValue({ gross: 0, fees: 0, net: 0, entries: [] });
    getAiChatHistory.mockResolvedValue([]);
  });

  test("does not show the traveler dashboard before login", () => {
    render(<App />);
    expect(screen.queryByText(/tourguide experience/i)).not.toBeInTheDocument();
  });

  test("shows the traveler dashboard for traveler accounts", async () => {
    localStorage.setItem(
      "tcx43_user",
      JSON.stringify({ name: "Test Traveler", role: "Tourist" }),
    );
    localStorage.setItem("tcx43_token", "demo-token");

    render(<App />);

    expect(
      await screen.findByText(/tourguide experience/i),
    ).toBeInTheDocument();
  });

  test("can toggle to English from the navbar", () => {
    render(<App />);
    const toggle = screen.getByRole("button", { name: "EN language toggle" });
    fireEvent.click(toggle);
    expect(screen.getByText(/how it works/i)).toBeInTheDocument();
  });

  test("opens the direct guide chat panel from a guide card", () => {
    render(<App />);
    return screen.findAllByRole("button", { name: /chat trực tiếp/i }, { timeout: 10000 }).then((chatButtons) => {
      fireEvent.click(chatButtons[0]);
      expect(screen.getByText(/chat trực tiếp với/i)).toBeInTheDocument();
    });
  });

  test("renders guides returned by the backend", async () => {
    getPublicGuides.mockResolvedValueOnce([
      {
        id: "backend-guide",
        name: "Backend Guide",
        location: "TP. Hồ Chí Minh",
        avatar: "/guide.jpg",
        rating: 5,
        reviews: 3,
        bio: "Local guide",
        tags: ["Culture"],
        rate: 30,
        languages: ["English"],
      },
    ]);

    render(<App />);

    expect(await screen.findByText("Backend Guide")).toBeInTheDocument();
    expect(getPublicGuides).toHaveBeenCalledTimes(1);
  });

  test("does not show sample guides when the database request fails", async () => {
    getPublicGuides.mockRejectedValueOnce(new Error("API unavailable"));

    render(<App />);

    expect(await screen.findByText("Không thể tải danh sách hướng dẫn viên.")).toBeInTheDocument();
    expect(await screen.findByText("(API unavailable)")).toBeInTheDocument();
    expect(screen.queryByText("Nguyễn Minh Anh")).not.toBeInTheDocument();
  });

  test("offers QR deposit payment for a booking that is still awaiting payment", async () => {
    getMyBookings.mockResolvedValueOnce([{
      id: "booking-awaiting-deposit",
      guide: { name: "Guide Example" },
      traveler: { name: "Traveler Example" },
      startDate: new Date().toISOString(),
      hours: 2,
      totalAmount: 800000,
      depositAmount: 400000,
      depositStatus: "unpaid",
      status: "awaiting_deposit",
      guideCompleted: false,
      travelerCompleted: false,
      reviews: [],
    }]);

    render(<BookingWorkspace currentUser={{ id: "traveler-1", role: "traveler" }} />);

    expect(
      await screen.findByRole("button", { name: "Tạo QR đặt cọc 50%" }),
    ).toBeInTheDocument();
  });
});
