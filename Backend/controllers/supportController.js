import SupportTicket from "../models/SupportTicket.js";

// GET ALL SUPPORT TICKETS FOR ADMIN
export const getAdminSupportTickets = async(req, res) => {
    try {
        const tickets = await SupportTicket.find()
            .populate("customer", "name email")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            total: tickets.length,
            tickets,
        });
    } catch (error) {
        console.error("Admin support fetch error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load support tickets.",
            error: error.message,
        });
    }
};

// UPDATE SUPPORT TICKET STATUS OR SEND ADMIN REPLY
export const updateAdminSupportTicket = async(req, res) => {
    try {
        const { status, reply } = req.body;

        const ticket = await SupportTicket.findById(req.params.id);

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Support ticket not found.",
            });
        }

        const allowedStatuses = [
            "Open",
            "In Progress",
            "Resolved",
        ];

        if (status !== undefined) {
            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid support ticket status.",
                });
            }

            ticket.status = status;
        }

        if (reply !== undefined) {
            if (typeof reply !== "string" || !reply.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a reply message.",
                });
            }

            ticket.replies.push({
                sender: (req.user && req.user.name) || "Admin",
                message: reply.trim(),
                date: new Date(),
            });
        }

        await ticket.save();

        return res.status(200).json({
            success: true,
            message: "Support ticket updated successfully.",
            ticket,
        });
    } catch (error) {
        console.error("Admin support update error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update support ticket.",
            error: error.message,
        });
    }
};