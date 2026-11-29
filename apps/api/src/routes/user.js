const router = require("express").Router();
const { requireAccount } = require("../middlewares/auth/require-account");

const {
  userCreatedAll,
  userCreatedDetail,
} = require("../controllers/user/user-created");
const { userApply } = require("../controllers/user/user-apply");
const { userSession } = require("../controllers/user/user-session");
const {
  readProfile,
  updateProfile,
} = require("../controllers/user/user-profile");

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get("/created", requireAccount, userCreatedAll);
router.get("/created/:projectId", requireAccount, userCreatedDetail);
router.get("/apply", requireAccount, userApply);
router.get("/session", userSession);
router.get("/profile", requireAccount, readProfile);
router.patch("/profile", requireAccount, updateProfile);

module.exports = router;
