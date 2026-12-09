import express from 'express';
import Request from '../models/Request.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import { notifyLawyerConnectionRequest, notifyClientConnectionAccepted } from '../utils/emailService.js';
import { isValidId } from '../socket/authz.js';

const router = express.Router();

router.post('/send', protect, async (req, res) => {
  const targetLawyerId = req.body.lawyerId || req.body.receiverId;
  const clientId = req.user._id || req.user.id;

  if (!targetLawyerId || !isValidId(targetLawyerId)) {
    return res.status(400).json({ message: "Valid Lawyer ID is required." });
  }

  if (targetLawyerId.toString() === clientId.toString()) {
    return res.status(400).json({ message: "You cannot send a connection request to yourself." });
  }

  try {
    const targetLawyer = await User.findById(targetLawyerId).select('name email role isVerified');
    if (!targetLawyer || targetLawyer.role !== 'lawyer' || !targetLawyer.isVerified) {
      return res.status(404).json({ message: "Verified advocate not found." });
    }

    const existingRequest = await Request.findOne({
      $or: [
        { sender: clientId, receiver: targetLawyerId },
        { sender: targetLawyerId, receiver: clientId }
      ]
    });

    if (existingRequest) {
      if (existingRequest.status === 'accepted') {
        return res.status(400).json({ message: "You are already connected." });
      }
      if (existingRequest.status === 'pending') {
        return res.status(400).json({ message: "Connection request already sent." });
      }
      existingRequest.sender = clientId;
      existingRequest.receiver = targetLawyerId;
      existingRequest.status = 'pending';
      await existingRequest.save();

      if (targetLawyer.email) {
        notifyLawyerConnectionRequest({
          lawyerEmail: targetLawyer.email,
          lawyerName: targetLawyer.name,
          clientName: req.user.name || 'A client',
          clientEmail: req.user.email
        }).catch((err) => console.error("Email send error:", err.message));
      }

      return res.status(201).json({ message: "Request sent successfully!", request: existingRequest });
    }

    const newRequest = await Request.create({ sender: clientId, receiver: targetLawyerId });

    if (targetLawyer.email) {
      notifyLawyerConnectionRequest({
        lawyerEmail: targetLawyer.email,
        lawyerName: targetLawyer.name,
        clientName: req.user.name || 'A client',
        clientEmail: req.user.email
      }).catch((err) => console.error("Email send error:", err.message));
    }

    return res.status(201).json({ message: "Request sent successfully!", request: newRequest });
  } catch (error) {
    console.error("Send request error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.get('/pending', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const requests = await Request.find({ receiver: myId, status: 'pending' })
      .populate('sender', 'name email profilePic');
    return res.json(requests.filter((r) => Boolean(r.sender)));
  } catch (error) {
    console.error("Pending requests error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.put('/accept/:id', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }
    const request = await Request.findById(req.params.id);
    
    if (!request) {
      return res.status(404).json({ message: "Request not found." });
    }

    const myId = req.user._id || req.user.id;
    if (request.receiver.toString() !== myId.toString()) {
      return res.status(403).json({ message: "Not authorized." });
    }

    request.status = 'accepted';
    await request.save();

    // Send email alert to client that lawyer accepted
    User.findById(request.sender).then(client => {
      if (client && client.email) {
        notifyClientConnectionAccepted({
          clientEmail: client.email,
          clientName: client.name,
          lawyerName: req.user.name || 'Your lawyer',
          lawyerId: myId
        }).catch(err => console.error("Email send error:", err.message));
      }
    }).catch(err => console.error("Find client error:", err.message));

    return res.json({ message: "Request Accepted. You can now chat!" });
  } catch (error) {
    console.error("Accept request error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.put('/reject/:id', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }
    const request = await Request.findById(req.params.id);
    
    if (!request) {
      return res.status(404).json({ message: "Request not found." });
    }

    const myId = req.user._id || req.user.id;
    if (request.receiver.toString() !== myId.toString()) {
      return res.status(403).json({ message: "Not authorized." });
    }

    request.status = 'rejected';
    await request.save();

    return res.json({ message: "Request rejected." });
  } catch (error) {
    console.error("Reject request error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.put('/restore/:id', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }
    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: "Request not found." });
    }
    const myId = req.user._id || req.user.id;
    if (request.receiver.toString() !== myId.toString()) {
      return res.status(403).json({ message: "Not authorized." });
    }
    request.status = 'pending';
    await request.save();
    return res.json({ message: "Request restored.", request });
  } catch (error) {
    console.error("Restore request error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.get('/status/:userId', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }
    const myId = req.user._id || req.user.id;
    const request = await Request.findOne({
      $or: [
        { sender: myId, receiver: req.params.userId },
        { sender: req.params.userId, receiver: myId  }
      ]
    });
    
    if (!request) return res.json({ status: 'none' });
    return res.json({ status: request.status });
  } catch (error) {
    console.error("Status check error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

router.get('/my-connections', protect, async (req , res) => {
    try {
        const myId = req.user._id || req.user.id;
        
        const connections = await Request.find({
            $or: [{ sender: myId }, { receiver: myId }],
            status: 'accepted'
        }).populate('sender receiver', 'name email role profilePic specialization e2eePublicKey e2eeKeyFingerprint');

        const connectedUsers = connections
            .map(conn => {
                if (!conn.sender?._id || !conn.receiver?._id) return null;
                return conn.sender._id.toString() === myId.toString() ? conn.receiver : conn.sender;
            })
            .filter(Boolean);
        
        return res.json(connectedUsers);
    } catch (error) {
        console.error("My connections error:", error.message);
        return res.status(500).json({ message: "Server Error" });
    }
});

export default router;