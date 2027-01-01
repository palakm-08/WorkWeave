const router = require('express').Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const authenticateToken = require('../middleware/authMiddleware');
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');   

const validateRegister = (req, res, next) => {
    const{username, user_email, user_password} = req.body;

    if(!username || !user_email || !user_password){
        return res.status(400).json({message : 'All fields are required'});
    }

    if( typeof username !== 'string' ||
        typeof user_email !=='string' ||
        typeof user_password !== 'string'
    ){
        return res.status(400).json({message : 'All the fields must be of type string'});
    }

    const cleanUsername = username.trim();
    const cleanEmail = user_email.trim().toLowerCase();

    if(cleanUsername.length < 5 || cleanUsername.length > 30){
        return res.status(400).json({message : 'Username must be between 5 and 30 characters long'});
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if(!emailRegex.test(cleanEmail)){
        return res.status(400).json({message : 'Please provide a valid email address'});
    }

    if(user_password.length < 8){
        return res.status(400).json({message : 'Password must be at least 8 characters long'});
    }

    req.body.username = cleanUsername;
    req.body.user_email = cleanEmail;

    next();
}

const validateLogin = (req, res, next) => {
    const {user_email, user_password} = req.body;

    if(!user_email || !user_password){
        return res.status(400).json({message : 'All fields are required'});
    }

    if( typeof user_email !== 'string' || 
        typeof user_password !== 'string'
    ){
        return res.status(400).json({message : 'All the fields must be of type string'});
    }

    const cleanEmail = user_email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if(!emailRegex.test(cleanEmail)){
        return res.status(400).json({message : 'Please provide a valid email address'});
    }
    req.body.user_email = cleanEmail;

    next();
}


router.post('/register', validateRegister, async(req, res) => {
    try{
        const  {username, user_email, user_password} = req.body;

        const existingUser = await User.findOne({
            $or : [
                {username : username},
                {user_email : user_email}
            ]
        });

        if(existingUser){
            return res.status(409).json({message : 'Username or email already exists'});
        }

        const newUser = new User({
            username,
            user_email,
            user_password
        })

        await newUser.save();

        return res.status(201).json({
            message : 'User registered successfully',
            user : {
                id : newUser._id,
                username : newUser.username,
                user_email : newUser.user_email
            }
        })

     } catch(err){
        if(err.code === 11000){
            return res.status(409).json({message : 'Username or email already exists'});
        }

        return res.status(500).json({message : 'Internal server error'});
     }
});

router.post('/login', validateLogin, async(req, res) => {
    try{
        const {user_email, user_password} = req.body;
        const user = await User.findOne({user_email : user_email}).select('+user_password');

        if(!user){
            return res.status(401).json({message : 'Invalid email or password'});
        }

        const isPasswordSame = await user.comparePassword(user_password);
        if(!isPasswordSame){
            return res.status(401).json({message : 'Invalid email or password'});
        }

        const token = jwt.sign(
            {id : user._id},
            process.env.JWT_SECRET,
            {expiresIn : process.env.JWT_EXPIRES_IN}
        )

        return res.status(200).json({
            message : 'User logged in successfully',
            token,
            user : {
                id : user._id,
                username : user.username,
                user_email : user.user_email
            }
        })
    } catch(err){
        return res.status(500).json({message : 'Internal server error'});
    }
});

router.get('/profile', authenticateToken, async(req, res) => {
    try{
        const user = await User.findById(req.user.id);

        if(!user){
            return res.status(404).json('User not found');
        }

        return res.status(200).json({
        message : 'User profile retrieved successfully',
        user 
    });
    }catch (err){
        return res.status(500).json({message : 'Internal server error.'});
    }
});

router.patch('/profile', authenticateToken, async(req, res) => {
    try{
        const {username, user_password, user_email, current_password} = req.body;

        const allowedFields = ['username', 'user_password', 'user_email', 'current_password'];

        const invalidFields = Object.keys(req.body).filter(field => !allowedFields.includes(field));

        if(invalidFields.length > 0){
            return res.status(400).json({message : 'Inavlid fields in request body ', invalidFields});
        }

    if(username  === undefined && user_password === undefined && user_email === undefined){
        return res.status(400).json({message : 'Atleast one field (username, user_email, user_password) must be provided for update'});
    }

    if(
        (username !==  undefined && typeof username !== 'string') ||
        (current_password !==  undefined && typeof current_password !== 'string') ||
        (user_email !==  undefined && typeof user_email !== 'string') ||
        (user_password !== undefined && typeof user_password !== 'string')) {
        return res.status(400).json({message : 'Invalid data type for one or more fields'});
    }

    if(username !== undefined){
        const cleanUsername = username.trim();
        if(cleanUsername.length < 5 || cleanUsername.length > 30){
        return res.status(400).json({message : 'Username must be between 5 and 30 characters long'});
    }

    req.body.username = cleanUsername;
}  

    if(user_email !== undefined){
        const cleanEmail = user_email.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        if(!emailRegex.test(cleanEmail)){
        return res.status(400).json({message : 'Please provide a valid email address'});
    }

    req.body.user_email = cleanEmail.toLowerCase();
}
    if(user_password !== undefined){
        if(user_password.length < 8){
        return res.status(400).json({message : 'Password must be at least 8 characters long'});
    }
    }

    const user = await User.findById(req.user.id).select('+user_password');

    if(!user){
        return res.status(404).json({message : 'User not found'});
    }

    if(user_password !== undefined){
        const isCurrentPasswordSame = await user.comparePassword(current_password);

        if(!isCurrentPasswordSame){
            return res.status(401).json({message : 'Current password is incorrect'});
        }

        const isPasswordSame = await user.comparePassword(user_password);

        if(isPasswordSame){
            return res.status(400).json({message : 'New password cannot be the same as the old password'});
        }
    }

    if(username !== undefined){
        user.username = req.body.username;
    }

    if(user_email !== undefined){
        user.user_email = req.body.user_email;
    }

    if(user_password !== undefined){
        user.user_password = req.body.user_password;
    }

    await user.save();

    return res.status(200).json({
        message : 'User profile updated successfully',
        user : {
            id : user._id,
            username : user.username,
            user_email : user.user_email
        }
    })
    } catch(err){
        if(err.code === 11000){
            return res.status(409).json({message : 'Username or email already exists'});
        }

        return res.status(500).json({message : 'Internal server error'});
    }
});

router.delete('/profile', authenticateToken, async(req, res) => {
    try{

        const user = await User.findById(req.user.id);

    if(!user){
        return res.status(404).json({message : 'User not found'});
    }

    const groupsCreatedByUser = await Group.find({created_by : req.user.id});
    const groupMemberships = await GroupMember.find({user : req.user.id});

    if(groupsCreatedByUser.length > 0 || groupMemberships.length > 0){
        return res.status(400).json({message : 'Cannot delete user. User is associated with existing groups or memberships'});
    }

    await User.findByIdAndDelete(req.user.id);

    return res.status(200).json({
        message : 'User deleted successfully',
        user : {
            id : user._id,
            username : user.username,
            user_email : user.user_email
        }
    })
        
    }catch(err){
        return res.status(500).json({message : 'Internal server error'})
    }
});

module.exports = router;