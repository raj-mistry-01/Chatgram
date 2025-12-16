const express = require("express")
const User = require("../models/User")
const router = express.Router();
const { body, validationResult } = require("express-validator")
const jwt = require("jsonwebtoken")
const JWT_SECRET = "escapethematrix"
var fetchuser = require("../middleware/fetchuser")
const bcrpyt = require("bcryptjs")
const nodemailer = require("nodemailer")

const LOGIN_USER_MAIL_TEMPLET = (link) => ({
    subject: "Verify Your Email – Welcome to ChatGram 💬",
    text: "Welcome to ChatGram! Please verify your email to start chatting.",
    html: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px; border-radius: 12px; background-color: #ffffff; border: 1px solid #e6e6e6;">
  
  <!-- Header -->
  <div style="text-align: center; margin-bottom: 20px;">
    <img src="https://your-chatgram-logo-url.png" alt="ChatGram" style="height: 60px; margin-bottom: 12px;" />
    <h2 style="margin: 0; color: #2c2c2c;">
      Welcome to <span style="color: #5865F2;">ChatGram</span> 💬
    </h2>
    <p style="color: #777; font-size: 14px; margin-top: 6px;">
      Connect. Chat. Share.
    </p>
  </div>

  <!-- Body -->
  <p style="color: #555; font-size: 16px; line-height: 1.6;">
    We're excited to have you join <strong>ChatGram</strong>!  
    To start chatting with friends and communities, please verify your email address.
  </p>

  <!-- CTA Button -->
  <div style="text-align: center; margin: 32px 0;">
    <a href="${link}"
       style="display: inline-block;
              background: linear-gradient(135deg, #5865F2, #8b5cf6);
              color: #ffffff;
              padding: 14px 28px;
              border-radius: 8px;
              text-decoration: none;
              font-size: 16px;
              font-weight: bold;">
      Verify Email
    </a>
  </div>

  <!-- Footer -->
  <p style="color: #777; font-size: 14px; line-height: 1.6;">
    If you didn’t create an account on ChatGram, you can safely ignore this email.
  </p>

  <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />

  <p style="text-align: center; color: #999; font-size: 12px;">
    © ${new Date().getFullYear()} ChatGram. All rights reserved.
  </p>
</div>
`
});


const sendMail = async (emailId, htmlContent) => {
    try {
        const auth = nodemailer.createTransport({
            host: "smtp.zoho.in",
            port: 465,
            secure: true,
            auth: {
                user: "makwanaraj0013@gmail.com",
                pass: "raj_mistry01",
            },
        });
        const receiver = {
            from: '"Chatgram" <makwanaraj0013@gmail.com>',
            to: emailId,
            ...htmlContent,
        };


        return new Promise((resolve, reject) => {
            auth.sendMail(receiver, (err, email_res) => {
                if (err) {
                    reject(new Error("Email sending failed"));
                } else {
                    resolve(email_res);
                }
            });
        });
    } catch (error) {
        throw new ApiError(500, "Something went wrong while sending the email");
    }
};

const verifyEmail = AsyncHandler(async (req, res) => {
    try {
        const { token } = req.query;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        // console.log()
        // console.log("---------------decoded------------------",decoded);
        const data = await User.findOneAndUpdate(
            { email: decoded.email },
            { $set: { verified: true } },
            { new: true }
        );
        // console.log("verified",data);

        return res.status(200).json("Email verified successfully");
    } catch (error) {
        throw new ApiError(500, "Something went wrong while verifying Email Address");
    }
});




// creating the user at root /api/authentication/createuser
router.post(
    "/createuser",
    [
        body("name", "Enter a valid a name").isLength({ min: 5 }),
        body("email", "Enter a valid a email").isEmail(),
        body("password", "Enter a valid a password , minimum length is 8").isLength({ min: 8 })
    ],
    async (req, res) => {
        let success = false
        const err = validationResult(req)
        if (!err.isEmpty()) {
            return res.json({ success, error: err.array()[0].msg })
        }
        try {
            let user = await User.findOne({ email: req.body.email })
            if (user) {
                const message = "Sorry a user already exists with this email"
                return res.status(400).json({
                    success,
                    error: message,
                })
            }
            success = true
            const salt = await bcrpyt.genSalt(10)
            const securedPassword = await bcrpyt.hash(req.body.password, salt)
            user = await User.create({
                name: req.body.name,
                email: req.body.email,
                password: securedPassword,
                profilephoto: req.body.profilephoto
            })
            const payload = {
                user: {
                    id: user.id
                }
            }
            const authToken = jwt.sign(payload, JWT_SECRET, {
                expiresIn: "30m"
            })

            const verifyLink = `http://localhost:3000/verify-email?token=${token}`;
            const loginEmailTemplate = LOGIN_USER_MAIL_TEMPLET(verifyLink);
            const send_email = await sendMail(email, loginEmailTemplate);
            res.json({ success, authToken, user })
        }
        catch (error) {
            res.status(400).json({ error: error.message })
        }
    }
)



// login the user at root /api/authentication/loginuser
router.post(
    "/loginuser",
    [
        body("email", "Enter a valid email").isEmail(),
        body("password", "Enter the valid password").isLength({ min: 8 })
    ],
    async (req, res) => {
        let success = false
        const err = validationResult(req)
        if (!err.isEmpty()) {
            return res.json({ erorr: err.array() })
        }
        try {
            const { email, password } = req.body
            // find the user 
            let user = await User.findOne({ email })
            if (!user) {
                return res.status(400).json({ success, error: "Please login through correct credintials" })
            }
            const payload = {
                user: {
                    id: user.id
                }
            }
            const authToken = jwt.sign(payload, JWT_SECRET)
            const passwordCompare = await bcrpyt.compare(password, user.password)
            if (passwordCompare) {
                success = true
                return res.status(200).json({ success, authToken })
            }
            else {
                return res.status(400).json({ success, error: "Please login through correct credintials" })
            }
        }
        catch (error) {
            res.status(401).json({ success, errormessage: error.message })
        }
    }
)

// fetching  the user data at root /api/authentication/getuser

router.post(
    "/getuser",
    fetchuser,
    async (req, res) => {
        let success = false
        try {
            const userId = req.user.id
            const user = await User.findById(userId).select("-password")
            success = true
            res.json(user)
        }
        catch (error) {
            res.json({ success, error: "hehehejii" }).status(400)
        }
    }
)

// fetching all user  at root /api/authentication/getuser
router.get(
    "/getalluser",
    async (req, res) => {
        User.find().then(users => res.json(users))
    }
)

// fetching the user by mongoid  at root /api/authentication/fetchuserbyid
router.post(
    "/fetchuserbyid",
    async (req, res) => {
        let success = false
        try {
            const user = await User.findById(req.body._id)
            success = true
            res.json({ success, user })
        } catch (error) {
            res.json({ success, error: error.message }).status(400)
        }
    }
)

// fetching the user by email  at root /api/authentication/email
router.post(
    "/fetchuserbyemail",
    async (req, res) => {
        try {
            const user = await User.find().where({ email: req.body.email }).select("_id")
            res.json(user)
        }
        catch (error) {
            res.json(error).status(400)
        }
    }
)

module.exports = router;